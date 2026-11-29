
import React, { useEffect, useRef } from "react";
import {
    View,
    Text,
    Animated,
    StyleSheet,
} from "react-native";
import LottieView from "lottie-react-native";

// Local animation files.
// Keeping these as static require calls allows Metro to bundle them.
const CHRISTMAS_ANIMATION = require("../../assets/animations/christmas.json");
const NEW_YEAR_ANIMATION = require("../../assets/animations/new-year.json");

type CelebrationType = "christmas" | "newYear";

interface ChatCelebrationProps {
    type: CelebrationType;
    visible: boolean;
    durationMs?: number;
    onFinish?: () => void;
}

export default function ChatCelebration({
    type,
    visible,
    durationMs = 10000,
    onFinish,
}: ChatCelebrationProps) {

    // Keep the latest callback without restarting the animation.
    const onFinishRef = useRef(onFinish);
    onFinishRef.current = onFinish;

    // Fade-in animation for the celebration banner.
    const bannerOpacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (!visible) return;

        bannerOpacity.setValue(0);

        const fadeAnimation = Animated.timing(bannerOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
        });

        fadeAnimation.start();

        // Automatically finish the celebration.
        const timer = setTimeout(() => {
            onFinishRef.current?.();
        }, durationMs);

        return () => {
            clearTimeout(timer);
            fadeAnimation.stop();
            bannerOpacity.stopAnimation();
        };
    }, [visible, type, durationMs, bannerOpacity]);

    if (!visible) return null;

    const isChristmas = type === "christmas";

    const animationSource = isChristmas
        ? CHRISTMAS_ANIMATION
        : NEW_YEAR_ANIMATION;

    return (
        <View
            pointerEvents="none"
            style={styles.overlay}
        >
            {/* Main transparent Lottie animation */}
            <LottieView
                source={animationSource}
                autoPlay
                loop
                resizeMode="contain"
                style={styles.animation}
            />

            {/* Celebration banner */}
            <Animated.View
                style={[
                    styles.banner,
                    {
                        opacity: bannerOpacity,
                    },
                ]}
            >
                <Text style={styles.bannerText}>
                    {isChristmas
                        ? "🎄 Merry Christmas! 🎁"
                        : "🎆 Happy New Year! 🎉"}
                </Text>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    overlay: {
        ...StyleSheet.absoluteFill,
        zIndex: 100,
        elevation: 100,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
    },

    animation: {
        ...StyleSheet.absoluteFill,
        width: "100%",
        height: "100%",
    },

    banner: {
        position: "absolute",
        top: 75,
        alignSelf: "center",
        backgroundColor: "rgba(35, 30, 65, 0.82)",
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 25,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.6)",
    },

    bannerText: {
        color: "#FFFFFF",
        fontSize: 15,
        fontWeight: "700",
    },
});
