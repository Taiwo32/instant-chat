
import React, { useEffect, useRef } from "react";
import {
    View,
    Text,
    Animated,
    StyleSheet,
    Dimensions,
} from "react-native";

type CelebrationType = "christmas" | "newYear";

interface ChatCelebrationProps {
    type: CelebrationType;
    visible: boolean;
    durationMs?: number;
    onFinish?: () => void;
}

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const PARTICLE_COUNT = 18;

export default function ChatCelebration({
    type,
    visible,
    durationMs = 10000,
    onFinish,
}: ChatCelebrationProps) {

    // Keep the callback current without restarting the animation.
    const onFinishRef = useRef(onFinish);
    onFinishRef.current = onFinish;

    // Create particles once, rather than recreating them on every render.
    const particlesRef = useRef<any[] | null>(null);

    if (!particlesRef.current) {
        particlesRef.current = Array.from(
            { length: PARTICLE_COUNT },
            (_, index) => ({
                id: index,
                left: 5 + Math.random() * 90,
                delay: index * 180,
                size: 18 + Math.random() * 15,
                drift: index % 2 === 0 ? -35 : 35,
                progress: new Animated.Value(0),
            })
        );
    }

    const bannerOpacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (!visible) return;

        const particles = particlesRef.current!;

        // Reset particles whenever a new celebration starts.
        particles.forEach((particle) => {
            particle.progress.setValue(0);
        });

        bannerOpacity.setValue(0);

        // Fade in the celebration banner.
        Animated.timing(bannerOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
        }).start();

        // Animate falling snow or confetti.
        const animations = particles.map((particle) =>
            Animated.sequence([
                Animated.delay(particle.delay),
                Animated.timing(particle.progress, {
                    toValue: 1,
                    duration: Math.max(1000, durationMs - particle.delay),
                    useNativeDriver: true,
                }),
            ])
        );

        Animated.parallel(animations).start();

        // Automatically finish the celebration.
        const timer = setTimeout(() => {
            onFinishRef.current?.();
        }, durationMs);

        return () => {
            clearTimeout(timer);

            particles.forEach((particle) => {
                particle.progress.stopAnimation();
            });

            bannerOpacity.stopAnimation();
        };
    }, [visible, type, durationMs, bannerOpacity]);

    if (!visible) return null;

    const isChristmas = type === "christmas";

    const particles = particlesRef.current!;

    return (
        <View
            pointerEvents="none"
            style={styles.overlay}
        >
            {/* Falling celebration particles */}
            {particles.map((particle) => {
                const translateY = particle.progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-50, SCREEN_HEIGHT + 80],
                });

                const translateX = particle.progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, particle.drift],
                });

                const opacity = particle.progress.interpolate({
                    inputRange: [0, 0.1, 0.85, 1],
                    outputRange: [0, 1, 1, 0],
                });

                return (
                    <Animated.Text
                        key={particle.id}
                        style={[
                            styles.particle,
                            {
                                left: `${particle.left}%`,
                                fontSize: particle.size,
                                opacity,
                                transform: [
                                    { translateY },
                                    { translateX },
                                ],
                            },
                        ]}
                    >
                        {isChristmas
                            ? "❄️🎄🎄"
                            : particle.id % 2 === 0
                                ? "🎊🎆"
                                : "✨"}
                    </Animated.Text>
                );
            })}

            {/* Temporary celebration banner */}
            <Animated.View
                style={[
                    styles.banner,
                    { opacity: bannerOpacity },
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
    },

    particle: {
        position: "absolute",
        top: -40,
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
