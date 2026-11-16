
import { StyleSheet } from "react-native";
import { Colors } from "../../constants/Colors";

export const styles = StyleSheet.create({
    container: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 16,
    },

    storyItem: {
        alignItems: "center",
        gap: 6,
    },

    addCircle: {
        width: 56,
        height: 56,
        borderRadius: 28,
        borderWidth: 2,
        borderStyle: "dashed",
        borderColor: Colors.outlineVariant,
        alignItems: "center",
        justifyContent: "center",
    },

    // Wrapper for your own story avatar
    myStoryAvatarWrapper: {
        width: 80,
        height: 80,
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
    },

    // Circular story border
    storyRing: {
        width: 76,
        height: 76,
        borderRadius: 38,
        borderWidth: 2.5,
        borderColor: Colors.primary,
        alignItems: "center",
        justifyContent: "center",
    },

    // Add story button
    addStoryBadge: {
        position: "absolute",
        right: -1,
        bottom: -1,
        width: 27,
        height: 27,
        borderRadius: 14,
        backgroundColor: Colors.primary,
        borderWidth: 2,
        borderColor: Colors.surface,
        alignItems: "center",
        justifyContent: "center",
    },

    label: {
        fontSize: 13,
        fontWeight: "500",
        color: Colors.onSurface,
        width: 64,
        textAlign: "center",
    },
});
