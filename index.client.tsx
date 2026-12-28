import { Team as Dashboard } from "./client/Team";
import { ActivityPanel } from "./client/ActivityPanel";
import { View, Text, Pressable } from "react-native";
import { useRef } from "react";
import type {
  PluginWorkspacePanelProps,
  PluginClientContext,
  PluginSidebarItemProps,
} from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
function Panel(props: PluginWorkspacePanelProps) {
  return (
    <View style={{ flex: 1 }}>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          props.openScreen({
            screenId: "kit",
            params: { workspaceId: props.workspaceId },
          })
        }
        style={{
          margin: 12,
          minHeight: 44,
          backgroundColor: "#65dfc0",
          borderRadius: 12,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Text style={{ fontWeight: "700", color: "#162338" }}>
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
