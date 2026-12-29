import { Team as Dashboard } from "./client/Team";
import { chrome, ring } from "./client/visual";
import { ActivityPanel } from "./client/ActivityPanel";
import { View, Text, Pressable } from "react-native";
import { useRef, useState } from "react";
import type {
  PluginWorkspacePanelProps,
  PluginClientContext,
  PluginSidebarItemProps,
} from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
function Panel(props: PluginWorkspacePanelProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Pressable
        accessibilityRole="button"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPress={() =>
          props.openScreen({
            screenId: "kit",
            params: { workspaceId: props.workspaceId },
          })
        }
        style={({ pressed }) => ({
          margin: 12,
          minHeight: 44,
          paddingHorizontal: 14,
          backgroundColor: chrome.mintDeep,
          borderRadius: 12,
          justifyContent: "center",
          alignItems: "center",
          opacity: pressed ? 0.82 : 1,
          ...ring(focused, chrome.ink),
        })}
      >
        <Text style={{ fontWeight: "700", color: chrome.ink }}>
          Open team dashboard
        </Text>
      </Pressable>
      <ActivityPanel {...props} />
    </View>
  );
}
function Item({ openScreen, currentScreen }: PluginSidebarItemProps) {
  const active = currentScreen?.screenId === "kit";
  const lastOpen = useRef(-Infinity);
  function open() {
    const now = performance.now();
    if (active || now - lastOpen.current < 450) return;
    lastOpen.current = now;
    openScreen({ screenId: "kit" });
  }
  return (
    <SidebarRow
      label="Team Kit"
      icon="LayoutDashboard"
      active={active}
      onPress={open}
    />
  );
}
export default function contribute(client: PluginClientContext) {
  const panel = client.addWorkspacePanel({
    id: "kit-activity",
    title: "Team activity",
    icon: "Users",
    Component: Panel,
  });
  const screen = client.addScreen({
    id: "kit",
    title: "Team Kit",
    Component: Dashboard,
  });
  const row = client.addSidebarHeaderItem({
    id: "kit",
    title: "Team Kit",
    Component: Item,
  });
  return async () => {
    await panel();
    await row();
    await screen();
  };
}
