
import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    ScrollView,
    ActivityIndicator,
    TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import Avatar from '@/components/Avatar';
import { api, useApp } from '@/context/AppContext';
import { User } from '@/types';
import { Colors } from '@/constants/Colors';

export default function PublicProfileScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const { users } = useApp();

    const [profile, setProfile] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;

        const fetchProfile = async () => {
            try {
                // First use the user already available in AppContext.
                const existingUser = users.find(
                    (user) => user._id === id
                );

                if (existingUser) {
                    setProfile(existingUser);
                }

                // Fetch the latest public profile information.
                const { data } = await api.get(
                    `/api/users/${id}`
                );

                if (active && data.success && data.user) {
                    setProfile(data.user);
                }
            } catch (error) {
                console.error('Public profile error:', error);
            } finally {
                if (active) setLoading(false);
            }
        };

        if (id) fetchProfile();

        return () => {
            active = false;
        };
    }, [id, users]);

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: Colors.surfaceLowest }}
            edges={['top']}
        >
            <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                padding: 16,
                borderBottomWidth: 1,
                borderBottomColor: Colors.surfaceHigh,
            }}>
                <TouchableOpacity onPress={() => router.back()}>
                    <Ionicons
                        name="arrow-back"
                        size={24}
                        color={Colors.onSurface}
                    />
                </TouchableOpacity>

                <Text style={{
                    fontSize: 18,
                    fontWeight: '600',
                    marginLeft: 20,
                    color: Colors.onSurface,
                }}>
                    Profile
                </Text>
            </View>

            {loading && !profile ? (
                <ActivityIndicator
                    style={{ marginTop: 60 }}
                    color={Colors.primary}
                    size="large"
                />
            ) : !profile ? (
                <View style={{
                    flex: 1,
                    justifyContent: 'center',
                    alignItems: 'center',
                }}>
                    <Text style={{ color: Colors.onSurfaceVariant }}>
                        Profile not found.
                    </Text>
                </View>
            ) : (
                <ScrollView contentContainerStyle={{
                    alignItems: 'center',
                    padding: 24,
                }}>
                    <Avatar
                        name={profile.name}
                        src={profile.avatar}
                        size={110}
                    />

                    <Text style={{
                        fontSize: 22,
                        fontWeight: '700',
                        marginTop: 16,
                        color: Colors.onSurface,
                    }}>
                        {profile.name}
                    </Text>

                    <Text style={{
                        fontSize: 15,
                        color: Colors.primary,
                        marginTop: 5,
                    }}>
                        @{profile.handle}
                    </Text>

                    <View style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        marginTop: 12,
                        gap: 6,
                    }}>
                        <View style={{
                            width: 9,
                            height: 9,
                            borderRadius: 5,
                            backgroundColor: profile.isOnline
                                ? '#22C55E'
                                : Colors.outlineVariant,
                        }} />

                        <Text style={{ color: Colors.onSurfaceVariant }}>
                            {profile.isOnline
                                ? 'Online'
                                : 'Offline'}
                        </Text>
                    </View>

                    {profile.bio ? (
                        <Text style={{
                            textAlign: 'center',
                            fontSize: 15,
                            lineHeight: 23,
                            marginTop: 24,
                            color: Colors.onSurfaceVariant,
                        }}>
                            {profile.bio}
                        </Text>
                    ) : null}
                </ScrollView>
            )}
        </SafeAreaView>
    );
}
