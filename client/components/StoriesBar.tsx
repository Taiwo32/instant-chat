
import { View, Text, FlatList, TouchableOpacity, Alert, Modal, TextInput, Image, ActivityIndicator, KeyboardAvoidingView, Platform, } from 'react-native';
import React, { useEffect, useState } from 'react';
import { VideoView, useVideoPlayer } from 'expo-video';
import { styles } from '@/assets/styles/StoriesBar.styles';
import { UserStory } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import * as ImagePicker from 'expo-image-picker';
import Avatar from './Avatar';
import { api, useApp } from '@/context/AppContext';

interface StoriesBarProps {
    onViewStory: (us: UserStory) => void;
}

type ComposerMode = 'text' | 'image' | 'video';

const TEXT_BACKGROUNDS = [
    '#252525',
    '#334B75',
    '#704264',
    '#285C50',
    '#8A4B32',
    '#51416B',
];

export default function StoriesBar({ onViewStory }: StoriesBarProps) {

    const [uploading, setUploading] = useState(false);
    const [composerVisible, setComposerVisible] = useState(false);
    const [composerMode, setComposerMode] = useState<ComposerMode | null>(null);

    const [content, setContent] = useState('');
    const [caption, setCaption] = useState('');
    const [backgroundColor, setBackgroundColor] = useState(TEXT_BACKGROUNDS[0]);

    const [selectedMedia, setSelectedMedia] =
        useState<ImagePicker.ImagePickerAsset | null>(null);

    const { userStories, fetchStories, auth } = useApp();

    const myStory = userStories.find(
        (us) => String(us.user._id) === String(auth.user?._id)
    );

    const otherStories = userStories.filter(
        (us) => String(us.user._id) !== String(auth.user?._id)
    );

    useEffect(() => {
        fetchStories();
    }, [fetchStories]);

    const resetComposer = () => {
        setComposerVisible(false);
        setComposerMode(null);
        setContent('');
        setCaption('');
        setSelectedMedia(null);
        setBackgroundColor(TEXT_BACKGROUNDS[0]);
    };

    const openComposer = () => {
        setComposerVisible(true);
    };

    const openTextComposer = () => {
        setComposerMode('text');
    };

    const pickMedia = async (type: 'image' | 'video') => {

        const { status } =
            await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (status !== 'granted') {
            Alert.alert(
                'Permission needed',
                'Allow access to your media library to post a status.'
            );
            return;
        }

        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: type === 'image' ? ['images'] : ['videos'],
                quality: 0.8,
                allowsEditing: false,
            });

            if (result.canceled || !result.assets[0]) return;

            setSelectedMedia(result.assets[0]);
            setComposerMode(type);
        } catch (error) {
            console.error('Media picker error:', error);
            Alert.alert('Error', 'Unable to open your media library.');
        }
    };

    const openMediaComposer = async (type: 'image' | 'video') => {
        await pickMedia(type);
    };

    const publishStory = async () => {

        if (uploading || !composerMode) return;

        if (composerMode === 'text' && !content.trim()) {
            Alert.alert('Empty status', 'Please enter some text.');
            return;
        }

        if (
            (composerMode === 'image' || composerMode === 'video') &&
            !selectedMedia
        ) {
            Alert.alert('Missing media', 'Please select a photo or video.');
            return;
        }

        setUploading(true);

        try {

            if (composerMode === 'text') {

                await api.post('/api/stories', {
                    content: content.trim(),
                    backgroundColor,
                });

            } else if (selectedMedia) {

                const formData = new FormData();

                const mimeType = selectedMedia.mimeType ||
                    (composerMode === 'video' ? 'video/mp4' : 'image/jpeg');

                const extension = mimeType.split('/')[1] || 'jpg';

                formData.append('file', {
                    uri: selectedMedia.uri,
                    type: mimeType,
                    name: selectedMedia.fileName ||
                        `story.${extension}`,
                } as any);

                formData.append('caption', caption.trim());

                const { data } = await api.post('/api/stories', formData, {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                    },
                });

                if (!data.success) {
                    throw new Error(data.message || 'Story upload failed');
                }
            }

            await fetchStories();

            resetComposer();

            Alert.alert('Success', 'Your status has been posted.');

        } catch (error: any) {

            console.error('Publish story error:', {
                message: error.message,
                response: error.response?.data,
                status: error.response?.status,
            });

            Alert.alert(
                'Upload failed',
                error.response?.data?.message || 'Failed to post your status.'
            );

        } finally {
            setUploading(false);
        }
    };

    return (
        <>

            <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.container}
                data={otherStories}
                keyExtractor={(item) => String(item.user._id)}
                extraData={auth.user?._id}
                ListHeaderComponent={
                    <View style={styles.storyItem}>

                        <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => {
                                if (myStory) {
                                    onViewStory(myStory);
                                } else {
                                    openComposer();
                                }
                            }}
                        >
                            {myStory ? (
                                <View style={styles.myStoryAvatarWrapper}>
                                    <View style={styles.storyRing}>
                                        <Avatar
                                            name={myStory?.user.name || auth.user?.name || 'You'}
                                            src={myStory?.user.avatar || auth.user?.avatar}
                                            size={68}
                                        />
                                    </View>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={openComposer}
                                        style={styles.addStoryBadge}
                                    >
                                        <Ionicons
                                            name="add"
                                            size={18}
                                            color={Colors.surfaceLowest}
                                        />
                                    </TouchableOpacity>
                                </View>
                            ) : (
                                <View style={styles.addCircle}>
                                    <Ionicons
                                        name="add"
                                        size={24}
                                        color={Colors.onSurfaceVariant}
                                    />
                                </View>
                            )}

                            <Text style={styles.label}>
                                Your Story
                            </Text>
                        </TouchableOpacity>

                    </View>
                }
                renderItem={({ item: us }) => (
                    <TouchableOpacity
                        style={styles.storyItem}
                        onPress={() => onViewStory(us)}
                    >
                        <View style={styles.storyRing}>
                            <Avatar
                                name={us.user.name}
                                size={68}
                                src={us.user.avatar}
                            />
                        </View>

                        <Text style={styles.label} numberOfLines={1}>
                            {us.user.name.split(' ')[0]}
                        </Text>
                    </TouchableOpacity>
                )}
            />


            <Modal
                visible={composerVisible}
                transparent
                animationType="slide"
                onRequestClose={resetComposer}
            >
                <KeyboardAvoidingView
                    style={{
                        flex: 1,
                        justifyContent: 'center',
                        backgroundColor: 'rgba(0,0,0,0.65)',
                        padding: 20,
                    }}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    <View style={{
                        backgroundColor: Colors.surfaceLowest,
                        borderRadius: 20,
                        padding: 20,
                        gap: 18,
                    }}>

                        <View style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                        }}>
                            <Text style={{
                                fontSize: 20,
                                fontWeight: '700',
                                color: Colors.primary,
                            }}>
                                {composerMode ? 'Create status' : 'Add to your story'}
                            </Text>

                            <TouchableOpacity onPress={resetComposer}>
                                <Ionicons
                                    name="close"
                                    size={26}
                                    color={Colors.onSurfaceVariant}
                                />
                            </TouchableOpacity>
                        </View>

                        {!composerMode ? (

                            <View style={{ gap: 12 }}>

                                <TouchableOpacity
                                    onPress={openTextComposer}
                                    style={optionStyle}
                                >
                                    <Ionicons name="text" size={25} color={Colors.primary} />
                                    <Text style={optionText}>Text status</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => openMediaComposer('image')}
                                    style={optionStyle}
                                >
                                    <Ionicons name="image" size={25} color={Colors.primary} />
                                    <Text style={optionText}>Photo status</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => openMediaComposer('video')}
                                    style={optionStyle}
                                >
                                    <Ionicons name="videocam" size={25} color={Colors.primary} />
                                    <Text style={optionText}>Video status</Text>
                                </TouchableOpacity>

                            </View>

                        ) : (

                            <>
                                {composerMode === 'text' ? (

                                    <View style={{
                                        backgroundColor,
                                        borderRadius: 14,
                                        minHeight: 190,
                                        padding: 16,
                                        justifyContent: 'center',
                                    }}>

                                        <TextInput
                                            value={content}
                                            onChangeText={setContent}
                                            placeholder="What's on your mind?"
                                            placeholderTextColor="#CCCCCC"
                                            multiline
                                            maxLength={700}
                                            textAlign="center"
                                            style={{
                                                color: '#FFFFFF',
                                                fontSize: 22,
                                                fontWeight: '600',
                                                minHeight: 130,
                                            }}
                                        />

                                    </View>

                                ) : (

                                    <>
                                        {selectedMedia && (
                                            <MediaPreview
                                                media={selectedMedia}
                                                mode={composerMode}
                                            />
                                        )}

                                        <TextInput
                                            value={caption}
                                            onChangeText={setCaption}
                                            placeholder="Write a caption..."
                                            placeholderTextColor={Colors.outlineVariant}
                                            multiline
                                            maxLength={500}
                                            style={{
                                                color: Colors.onSurface,
                                                borderWidth: 1,
                                                borderColor: Colors.outlineVariant,
                                                borderRadius: 12,
                                                padding: 12,
                                                minHeight: 75,
                                                textAlignVertical: 'top',
                                            }}
                                        />
                                    </>

                                )}

                                {composerMode === 'text' && (
                                    <View style={{
                                        flexDirection: 'row',
                                        justifyContent: 'center',
                                        gap: 12,
                                    }}>
                                        {TEXT_BACKGROUNDS.map(color => (
                                            <TouchableOpacity
                                                key={color}
                                                onPress={() => setBackgroundColor(color)}
                                                style={{
                                                    width: 32,
                                                    height: 32,
                                                    borderRadius: 16,
                                                    backgroundColor: color,
                                                    borderWidth: backgroundColor === color ? 3 : 0,
                                                    borderColor: '#FFFFFF',
                                                }}
                                            />
                                        ))}
                                    </View>
                                )}

                                <TouchableOpacity
                                    onPress={publishStory}
                                    disabled={uploading}
                                    style={{
                                        backgroundColor: Colors.primary,
                                        borderRadius: 12,
                                        padding: 15,
                                        alignItems: 'center',
                                        flexDirection: 'row',
                                        justifyContent: 'center',
                                        gap: 8,
                                        opacity: uploading ? 0.6 : 1,
                                    }}
                                >
                                    {uploading ? (
                                        <ActivityIndicator color="#FFFFFF" />
                                    ) : (
                                        <Ionicons
                                            name="send"
                                            size={19}
                                            color="#FFFFFF"
                                        />
                                    )}

                                    <Text style={{
                                        color: '#FFFFFF',
                                        fontWeight: '700',
                                    }}>
                                        {uploading ? 'Publishing...' : 'Share status'}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => {
                                        setComposerMode(null);
                                        setContent('');
                                        setCaption('');
                                        setSelectedMedia(null);
                                    }}
                                >
                                    <Text style={{
                                        textAlign: 'center',
                                        color: Colors.onSurfaceVariant,
                                    }}>
                                        Back to options
                                    </Text>
                                </TouchableOpacity>

                            </>
                        )}

                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </>
    );
}

function MediaPreview({
    media,
    mode,
}: {
    media: ImagePicker.ImagePickerAsset;
    mode: 'image' | 'video';
}) {

    const player = useVideoPlayer(
        mode === 'video' ? { uri: media.uri } : null,
        (p) => {
            p.loop = true;
        }
    );

    useEffect(() => {
        if (mode === 'video') {
            player.play();
        }

        return () => {
            player.pause();
        };
    }, [mode, player]);

    if (mode === 'video') {
        return (
            <VideoView
                player={player}
                style={{
                    width: '100%',
                    height: 250,
                    borderRadius: 12,
                }}
                contentFit="contain"
            />
        );
    }

    return (
        <Image
            source={{ uri: media.uri }}
            style={{
                width: '100%',
                height: 250,
                borderRadius: 12,
            }}
            resizeMode="contain"
        />
    );
}

const optionStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 15,
    padding: 15,
    borderRadius: 12,
    backgroundColor: Colors.surface,
};

const optionText = {
    color: Colors.onSurface,
    fontSize: 16,
    fontWeight: '600' as const,
};
