
import { View, Text, Animated, Modal, TouchableOpacity, Image, TextInput, Alert, ActivityIndicator, KeyboardAvoidingView, Keyboard, Platform, } from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { UserStory, Story, Conversation, Message } from '@/types';
import { styles } from '@/assets/styles/StoryViewer.styles';
import Avatar from './Avatar';
import { Ionicons } from '@expo/vector-icons';
import { VideoView, useVideoPlayer } from 'expo-video';
import { api, useApp } from '@/context/AppContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const STORY_DURATION = 5000;

const TEXT_BACKGROUNDS = [
    '#252525',
    '#334B75',
    '#704264',
    '#285C50',
    '#8A4B32',
    '#51416B',
];

interface Props {
    userStory: UserStory;
    onClose: () => void;
}

export default function StoryViewer({ userStory, onClose }: Props) {

    const { auth, fetchStories, conversations, setConversations, setSelectedConversation, sendWsEvent, } = useApp();

    const insets = useSafeAreaInsets();

    // Navigation for opening the status owner's conversation.
    const router = useRouter();

    // Text entered when replying to another user's status.
    const [replyText, setReplyText] = useState('');

    // Prevent multiple submissions while sending a status reply.
    const [sendingReply, setSendingReply] = useState(false);

    const [stories, setStories] = useState<Story[]>(userStory.stories);
    const [currentIndex, setCurrentIndex] = useState(0);

    const [editVisible, setEditVisible] = useState(false);
    const [editContent, setEditContent] = useState('');
    const [editCaption, setEditCaption] = useState('');
    const [editBackgroundColor, setEditBackgroundColor] =
        useState('#252525');

    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);

    // Pause the current status while the user is replying.
    const [replyPaused, setReplyPaused] = useState(false);



    const progressAnim = useRef(new Animated.Value(0)).current;
    const animRef = useRef<Animated.CompositeAnimation | null>(null);

    // Remember the exact progress when editing starts
    const progressValueRef = useRef(0);

    // Identify which story is currently being viewed
    const lastProgressStoryRef = useRef<string | null>(null);


    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    const story = stories[currentIndex];

    const isOwner = auth.user?._id === userStory.user._id;



    // Send a reply to the currently viewed status.
    const sendStatusReply = async () => {
        const messageText = replyText.trim();

        // Only another user's status can receive a reply.
        if (!story || isOwner || !messageText || sendingReply) {
            return;
        }

        try {
            setSendingReply(true);

            // Save the status reply through the existing message endpoint.
            const { data } = await api.post<{
                success: boolean;
                message: Message;
            }>('/api/messages/send', {
                receiverId: userStory.user._id,
                text: messageText,
                statusReply: {
                    statusId: story._id,
                },
            });

            if (!data.success || !data.message) {
                throw new Error('Failed to send status reply');
            }

            const sentMessage = data.message;
            const conversationId = String(sentMessage.conversationId);

            // First check whether this conversation already exists locally.
            let conversation =
                conversations.find((c) => c._id === conversationId) || null;

            // If it does not exist, fetch the latest conversation list.
            if (!conversation) {
                try {
                    const { data: conversationData } = await api.get<{
                        success: boolean;
                        conversations: Conversation[];
                    }>('/api/messages/conversations');

                    if (conversationData.success) {
                        setConversations(conversationData.conversations);

                        conversation =
                            conversationData.conversations.find(
                                (c) => c._id === conversationId
                            ) || null;
                    }
                } catch (error) {
                    console.error('Fetch status conversation error:', error);
                }
            }

            // Fallback for a newly created conversation.
            // This ensures the chat screen has a participant to display.
            const conversationToOpen: Conversation = conversation
                ? {
                    ...conversation,
                    lastMessage: sentMessage,
                    updatedAt: sentMessage.createdAt,
                }
                : {
                    _id: conversationId,
                    participant: userStory.user,
                    lastMessage: sentMessage,
                    updatedAt: sentMessage.createdAt,
                };

            // Update the local conversation list.
            setConversations((prev) => {
                const exists = prev.some(
                    (c) => c._id === conversationId
                );

                if (exists) {
                    return prev
                        .map((c) =>
                            c._id === conversationId
                                ? conversationToOpen
                                : c
                        )
                        .sort(
                            (a, b) =>
                                new Date(b.updatedAt).getTime() -
                                new Date(a.updatedAt).getTime()
                        );
                }

                return [conversationToOpen, ...prev];
            });

            // Make the conversation available before navigation.
            setSelectedConversation(conversationToOpen);

            // Notify the recipient through the existing WebSocket flow.
            sendWsEvent({
                type: 'message',
                receiverId: userStory.user._id,
                payload: sentMessage,
            });

            setReplyText('');

            // Close the status viewer before opening the conversation.
            onCloseRef.current();

            router.push(`/chat/${conversationId}` as any);

        } catch (error: any) {
            console.error('STATUS REPLY ERROR:', {
                message: error.message,
                status: error.response?.status,
                response: error.response?.data,
            });

            Alert.alert(
                'Reply failed',
                error.response?.data?.message ||
                error.message ||
                'Could not send your status reply.'
            );

        } finally {
            setSendingReply(false);
        }
    };



    // Move to the next story
    const goNext = () => {
        animRef.current?.stop();

        setCurrentIndex((index) => {
            if (index < stories.length - 1) {
                return index + 1;
            }

            onCloseRef.current();
            return index;
        });
    };

    // Move to the previous story
    const goPrev = () => {
        animRef.current?.stop();

        setCurrentIndex((index) =>
            index > 0 ? index - 1 : index
        );
    };


    const handleVideoProgress = (value: number) => {
        const safeProgress = Math.max(0, Math.min(1, value));

        progressValueRef.current = safeProgress;
        progressAnim.setValue(safeProgress);
    };

    const handleVideoEnded = () => {
        progressValueRef.current = 1;
        progressAnim.setValue(1);

        goNext();
    };

    // Pause the current story and preserve its exact progress.
    const pauseStory = () => {
        progressAnim.stopAnimation((value) => {
            progressValueRef.current = Math.max(
                0,
                Math.min(1, value)
            );

            animRef.current = null;

            setReplyPaused(true);
        });
    };

    // Resume the story from where it was paused.
    const resumeStory = () => {
        setReplyPaused(false);
    };



    // Story progress animation with pause/resume support

    useEffect(() => {
        if (!story) return;

        // Reset progress only when a different story is displayed
        const isNewStory = lastProgressStoryRef.current !== story._id;

        if (isNewStory) {
            lastProgressStoryRef.current = story._id;
            progressValueRef.current = 0;
            progressAnim.setValue(0);
        }

        // Stop any previous animation
        animRef.current?.stop();
        animRef.current = null;

        // Videos control their own progress through Expo Video
        if (story.mediaType === 'video') {
            return;
        }
        // Pause text/image progress while editing or replying.
        if (editVisible || replyPaused) {
            return;
        }

        const startingProgress = progressValueRef.current;

        const remainingDuration =
            STORY_DURATION * (1 - startingProgress);

        const animation = Animated.timing(progressAnim, {
            toValue: 1,
            duration: remainingDuration,
            useNativeDriver: false,
        });

        animRef.current = animation;

        animation.start(({ finished }) => {
            if (!finished) return;

            progressValueRef.current = 1;
            goNext();
        });

        return () => {
            animation.stop();
        };

    }, [currentIndex, stories.length, editVisible, replyPaused, story?._id]);

    // Pause the story when the keyboard opens.
    // Resume it when the keyboard closes, unless a reply is being sent.
    useEffect(() => {
        const keyboardShowListener = Keyboard.addListener(
            'keyboardDidShow',
            pauseStory
        );

        const keyboardHideListener = Keyboard.addListener(
            'keyboardDidHide',
            () => {
                if (!sendingReply) {
                    resumeStory();
                }
            }
        );

        return () => {
            keyboardShowListener.remove();
            keyboardHideListener.remove();
        };
    }, [sendingReply]);

    // Open edit modal

    const openEdit = () => {
        if (!story || !isOwner) return;

        setEditContent(story.content || '');
        setEditCaption(story.caption || '');
        setEditBackgroundColor(story.backgroundColor || '#252525');

        // Stop the animation and preserve its current position
        progressAnim.stopAnimation((value) => {
            progressValueRef.current = Math.max(0, Math.min(1, value));

            animRef.current = null;

            // Open the editor after capturing progress
            setEditVisible(true);
        });
    };


    // Save edited status
    const saveEdit = async () => {

        if (!story || saving) return;

        if (
            story.mediaType === 'text' &&
            !editContent.trim()
        ) {
            Alert.alert('Empty status', 'Please enter some text.');
            return;
        }

        setSaving(true);

        try {

            const payload = story.mediaType === 'text'
                ? {
                    content: editContent.trim(),
                    backgroundColor: editBackgroundColor,
                }
                : {
                    caption: editCaption.trim(),
                };

            const { data } = await api.patch(
                `/api/stories/${story._id}`,
                payload
            );

            if (!data.success) {
                throw new Error(data.message || 'Update failed');
            }

            setStories((previous) =>
                previous.map((item) =>
                    item._id === story._id
                        ? {
                            ...item,
                            ...(story.mediaType === 'text'
                                ? {
                                    content: editContent.trim(),
                                    backgroundColor: editBackgroundColor,
                                }
                                : {
                                    caption: editCaption.trim(),
                                }),
                        }
                        : item
                )
            );

            setEditVisible(false);

            await fetchStories();

            Alert.alert('Success', 'Your status has been updated.');

        } catch (error: any) {

            console.error('UPDATE STORY ERROR:', {
                message: error.message,
                status: error.response?.status,
                response: error.response?.data,
            });

            Alert.alert(
                'Update failed',
                error.response?.data?.message || 'Could not update your status.'
            );

        } finally {
            setSaving(false);
        }
    };

    // Delete status
    const confirmDelete = async () => {

        if (!story || deleting) return;

        setDeleting(true);

        try {

            const { data } = await api.delete(
                `/api/stories/${story._id}`
            );

            if (!data.success) {
                throw new Error(data.message || 'Delete failed');
            }

            const remainingStories = stories.filter(
                item => item._id !== story._id
            );

            setStories(remainingStories);

            setEditVisible(false);

            await fetchStories();

            if (remainingStories.length === 0) {
                onCloseRef.current();
            } else if (currentIndex >= remainingStories.length) {
                setCurrentIndex(remainingStories.length - 1);
            }

        } catch (error: any) {

            console.error('DELETE STORY ERROR:', {
                message: error.message,
                status: error.response?.status,
                response: error.response?.data,
            });

            Alert.alert(
                'Delete failed',
                error.response?.data?.message || 'Could not delete your status.'
            );

        } finally {
            setDeleting(false);
        }
    };

    const deleteStory = () => {

        if (!story || !isOwner) return;

        Alert.alert(
            'Delete status?',
            'Are you sure you want to delete this status? This action cannot be undone.',
            [
                {
                    text: 'Cancel',
                    style: 'cancel',
                },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: () => {
                        void confirmDelete();
                    },
                },
            ]
        );
    };

    if (!story) return null;

    return (
        <Modal
            visible
            animationType="fade"
            statusBarTranslucent
            onRequestClose={onClose}
        >
            <View style={styles.container}>

                {/* Progress bars */}

                <View style={styles.progressRow}>
                    {stories.map((_, index) => (
                        <View key={index} style={styles.progressTrack}>
                            <Animated.View
                                style={[
                                    styles.progressFill,
                                    index < currentIndex
                                        ? { width: '100%' }
                                        : index === currentIndex
                                            ? {
                                                width: progressAnim.interpolate({
                                                    inputRange: [0, 1],
                                                    outputRange: ['0%', '100%'],
                                                }),
                                            }
                                            : { width: '0%' },
                                ]}
                            />
                        </View>
                    ))}
                </View>

                {/* Header */}

                <View style={styles.header}>

                    <View style={styles.userRow}>
                        <Avatar
                            name={userStory.user.name}
                            src={userStory.user.avatar}
                            size={38}
                        />

                        <View>
                            <Text style={styles.userName}>
                                {isOwner ? 'You' : userStory.user.name}
                            </Text>

                            <Text style={styles.userHandle}>
                                @{userStory.user.handle}
                            </Text>
                        </View>
                    </View>

                    <View style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 18,
                    }}>

                        {isOwner && (
                            <>
                                <TouchableOpacity onPress={openEdit}>
                                    <Ionicons
                                        name="create-outline"
                                        size={24}
                                        color="#FFFFFF"
                                    />
                                </TouchableOpacity>

                                <TouchableOpacity onPress={deleteStory}>
                                    <Ionicons
                                        name="trash-outline"
                                        size={23}
                                        color="#FF6B6B"
                                    />
                                </TouchableOpacity>
                            </>
                        )}

                        <TouchableOpacity
                            onPress={onClose}
                            style={styles.closeBtn}
                        >
                            <Ionicons
                                name="close"
                                size={26}
                                color="rgba(255,255,255,0.85)"
                            />
                        </TouchableOpacity>

                    </View>
                </View>

                {/* Text status */}

                {story.mediaType === 'text' ? (

                    <View
                        style={[
                            styles.media,
                            {
                                backgroundColor:
                                    story.backgroundColor || '#252525',
                                justifyContent: 'center',
                                alignItems: 'center',
                                paddingHorizontal: 30,
                            },
                        ]}
                    >
                        <Text
                            style={{
                                color: '#FFFFFF',
                                fontSize: 27,
                                fontWeight: '700',
                                textAlign: 'center',
                                lineHeight: 38,
                            }}
                        >
                            {story.content}
                        </Text>
                    </View>

                ) : (

                    story.mediaType === 'video' && story.mediaUrl ? (

                        <StoryVideoPlayer
                            key={story._id}
                            uri={story.mediaUrl}
                            style={styles.media}
                            paused={editVisible || replyPaused}
                            onProgress={handleVideoProgress}
                            onEnded={handleVideoEnded}
                        />

                    ) : story.mediaUrl ? (

                        <Image
                            source={{ uri: story.mediaUrl }}
                            style={styles.media}
                            resizeMode="contain"
                        />

                    ) : (

                        <View style={[
                            styles.media,
                            {
                                justifyContent: 'center',
                                alignItems: 'center',
                                backgroundColor: '#252525',
                            },
                        ]}>
                            <Text style={{ color: '#FFFFFF' }}>
                                Media unavailable
                            </Text>
                        </View>

                    )
                )}

                {/* Caption */}

                {story.mediaType !== 'text' && !!story.caption?.trim() && (
                    <View
                        style={{
                            position: 'absolute',
                            bottom: Math.max(insets.bottom, 12) + 110,
                            left: 20,
                            right: 20,
                            backgroundColor: 'rgba(0,0,0,0.65)',
                            paddingHorizontal: 14,
                            paddingVertical: 12,
                            borderRadius: 12,
                            zIndex: 5,
                        }}
                    >
                        <Text style={{
                            color: '#FFFFFF',
                            fontSize: 15,
                            textAlign: 'center',
                            lineHeight: 22,
                        }}>
                            {story.caption}
                        </Text>
                    </View>
                )}


                {/* Status reply input - visible only when viewing another user's status. */}
                {!isOwner && (
                    <KeyboardAvoidingView
                        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                        style={{
                            position: 'absolute',
                            bottom: Math.max(insets.bottom, 12) + 16,
                            left: 15,
                            right: 15,
                            zIndex: 20,
                            elevation: 20,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                backgroundColor: 'rgba(35,35,35,0.95)',
                                borderRadius: 28,
                                paddingHorizontal: 15,
                                paddingVertical: 5,
                                borderWidth: 1,
                                borderColor: 'rgba(255,255,255,0.25)',
                            }}
                        >
                            <TextInput
                                value={replyText}
                                onChangeText={setReplyText}
                                onFocus={pauseStory}
                                placeholder="Reply to status..."
                                placeholderTextColor="#CCCCCC"
                                style={{
                                    flex: 1,
                                    color: '#FFFFFF',
                                    fontSize: 15,
                                    maxHeight: 90,
                                    paddingVertical: 10,
                                }}
                                multiline
                                maxLength={1000}
                                editable={!sendingReply}
                                returnKeyType="default"
                            />

                            <TouchableOpacity
                                onPress={sendStatusReply}
                                disabled={!replyText.trim() || sendingReply}
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 20,
                                    backgroundColor: replyText.trim()
                                        ? '#286B52'
                                        : '#555555',
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    marginLeft: 8,
                                }}
                            >
                                {sendingReply ? (
                                    <ActivityIndicator color="#FFFFFF" size="small" />
                                ) : (
                                    <Ionicons
                                        name="send"
                                        size={19}
                                        color="#FFFFFF"
                                    />
                                )}
                            </TouchableOpacity>
                        </View>
                    </KeyboardAvoidingView>
                )}


                {/* Tap zones */}

                <View style={styles.tapZones}>
                    <TouchableOpacity
                        style={styles.tapHalf}
                        onPress={goPrev}
                    />

                    <TouchableOpacity
                        style={styles.tapHalf}
                        onPress={goNext}
                    />
                </View>

                {/* Edit modal */}

                <Modal
                    visible={editVisible}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setEditVisible(false)}
                >
                    <KeyboardAvoidingView
                        style={{
                            flex: 1,
                            justifyContent: 'center',
                            padding: 20,
                            backgroundColor: 'rgba(0,0,0,0.75)',
                        }}
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    >
                        <View style={{
                            backgroundColor: '#FFFFFF',
                            borderRadius: 18,
                            padding: 20,
                            gap: 16,
                        }}>

                            <Text style={{
                                fontSize: 20,
                                fontWeight: '700',
                                color: '#222222',
                            }}>
                                Edit your status
                            </Text>

                            {story.mediaType === 'text' ? (

                                <>
                                    <View style={{
                                        backgroundColor: editBackgroundColor,
                                        borderRadius: 12,
                                        padding: 12,
                                    }}>
                                        <TextInput
                                            value={editContent}
                                            onChangeText={setEditContent}
                                            placeholder="Edit your status..."
                                            placeholderTextColor="#CCCCCC"
                                            multiline
                                            maxLength={700}
                                            style={{
                                                color: '#FFFFFF',
                                                fontSize: 19,
                                                minHeight: 120,
                                                textAlign: 'center',
                                                textAlignVertical: 'center',
                                            }}
                                        />
                                    </View>

                                    <Text style={{
                                        fontWeight: '600',
                                        color: '#333333',
                                    }}>
                                        Background colour
                                    </Text>

                                    <View style={{
                                        flexDirection: 'row',
                                        justifyContent: 'space-between',
                                    }}>
                                        {TEXT_BACKGROUNDS.map(color => (
                                            <TouchableOpacity
                                                key={color}
                                                onPress={() => setEditBackgroundColor(color)}
                                                style={{
                                                    width: 32,
                                                    height: 32,
                                                    borderRadius: 16,
                                                    backgroundColor: color,
                                                    borderWidth:
                                                        editBackgroundColor === color ? 3 : 0,
                                                    borderColor: '#111111',
                                                }}
                                            />
                                        ))}
                                    </View>
                                </>

                            ) : (

                                <TextInput
                                    value={editCaption}
                                    onChangeText={setEditCaption}
                                    placeholder="Edit your caption..."
                                    placeholderTextColor="#888888"
                                    multiline
                                    maxLength={500}
                                    style={{
                                        color: '#222222',
                                        borderWidth: 1,
                                        borderColor: '#DDDDDD',
                                        borderRadius: 12,
                                        padding: 12,
                                        minHeight: 100,
                                        textAlignVertical: 'top',
                                    }}
                                />

                            )}

                            <TouchableOpacity
                                onPress={saveEdit}
                                disabled={saving}
                                style={{
                                    backgroundColor: '#286B52',
                                    padding: 14,
                                    borderRadius: 12,
                                    alignItems: 'center',
                                    flexDirection: 'row',
                                    justifyContent: 'center',
                                    gap: 8,
                                    opacity: saving ? 0.6 : 1,
                                }}
                            >
                                {saving && (
                                    <ActivityIndicator color="#FFFFFF" />
                                )}

                                <Text style={{
                                    color: '#FFFFFF',
                                    fontWeight: '700',
                                }}>
                                    {saving ? 'Saving...' : 'Save changes'}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => setEditVisible(false)}
                                disabled={saving}
                            >
                                <Text style={{
                                    textAlign: 'center',
                                    color: '#666666',
                                }}>
                                    Cancel
                                </Text>
                            </TouchableOpacity>

                        </View>
                    </KeyboardAvoidingView>
                </Modal>

            </View>
        </Modal>
    );
}


function StoryVideoPlayer({
    uri,
    style,
    paused,
    onProgress,
    onEnded,
}: {
    uri: string;
    style: any;
    paused: boolean;
    onProgress: (progress: number) => void;
    onEnded: () => void;
}) {

    const player = useVideoPlayer({ uri }, (p) => {
        p.loop = false;

        // Update playback progress every 0.1 seconds
        p.timeUpdateEventInterval = 0.1;

        p.play();
    });

    // Keep callbacks current without repeatedly registering listeners
    const onProgressRef = useRef(onProgress);
    const onEndedRef = useRef(onEnded);

    useEffect(() => {
        onProgressRef.current = onProgress;
        onEndedRef.current = onEnded;
    }, [onProgress, onEnded]);

    // Listen for video progress and completion
    useEffect(() => {

        const progressSubscription = player.addListener(
            'timeUpdate',
            () => {
                const duration = player.duration;

                if (duration > 0) {
                    const progress =
                        player.currentTime / duration;

                    onProgressRef.current(progress);
                }
            }
        );

        const endSubscription = player.addListener(
            'playToEnd',
            () => {
                onEndedRef.current();
            }
        );

        return () => {
            progressSubscription.remove();
            endSubscription.remove();
        };

    }, [player]);

    // Pause and resume video when editing
    useEffect(() => {
        if (paused) {
            player.pause();
        } else {
            player.play();
        }
    }, [paused, player]);

    return (
        <VideoView
            player={player}
            style={style}
            nativeControls={false}
        />
    );
}

