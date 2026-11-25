
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator, Image, TextInput, Alert, Modal, Pressable, } from 'react-native';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '@/assets/styles/ChatScreen.styles';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import { formatTime } from '@/utils/formatTime';
import Avatar from '@/components/Avatar';
import { FlatList } from 'react-native-gesture-handler';
import Bubble from '@/components/Bubble';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { api, useApp } from '@/context/AppContext';
import { Message } from '@/types';

import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState, useAudioPlayer, useAudioPlayerStatus, } from 'expo-audio';

import * as Clipboard from 'expo-clipboard';

export default function ChatScreen() {

    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();

    const {
        auth,
        messages,
        users,
        selectedConversation,
        typingUsers,
        setSelectedConversation,
        setConversations,
        setMessages,
        sendWsEvent,
        setActiveConversation,
    } = useApp();

    const [text, setText] = useState('');
    const [reactionMessageId, setReactionMessageId] =
        useState<string | null>(null);
    const [replyingTo, setReplyingTo] = useState<Message | null>(null);
    const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
    const [editingText, setEditingText] = useState('');
    const [savingEdit, setSavingEdit] = useState(false);

    const reactionEmojis = ['❤️', '😂', '👍', '😮', '😢', '🙏'];

    const [sending, setSending] = useState(false);
    const [loading, setLoading] = useState(false);

    const [mediaUri, setMediaUri] = useState<string | null>(null);
    const [mediaMime, setMediaMime] = useState<string>('image/jpeg');
    const [mediaName, setMediaName] = useState<string>('media.jpg');

    const flatListRef = useRef<FlatList>(null);
    // Tracks whether the user is currently near the bottom of the chat.
    const isNearBottomRef = useRef(true);
    // Records the number of messages before the latest update.
    const previousMessageCountRef = useRef(0);
    const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const partner = selectedConversation?.participant;

    const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
    const recorderState = useAudioRecorderState(audioRecorder);

    const selectedReactionMessage = messages.find(
        (msg) => msg._id === reactionMessageId
    );

    // Microphone permission and audio setup
    useEffect(() => {
        const setupAudio = async () => {
            const permission =
                await AudioModule.requestRecordingPermissionsAsync();

            if (!permission.granted) {
                Alert.alert(
                    'Microphone permission',
                    'Please allow microphone access to record voice messages.'
                );
                return;
            }

            await setAudioModeAsync({
                allowsRecording: true,
                playsInSilentMode: true,
            });
        };

        setupAudio().catch((error) => {
            console.error('Audio setup error:', error);
            Alert.alert(
                'Audio Error',
                'Could not set up audio recording.'
            );
        });
    }, []);

    // Start recording
    const startRecording = async () => {
        try {
            await audioRecorder.prepareToRecordAsync();
            audioRecorder.record();
        } catch (error) {
            console.error('Start recording error:', error);
            Alert.alert(
                'Recording Error',
                'Could not start recording.'
            );
        }
    };

    // Stop recording
    const stopRecording = async () => {
        try {
            await audioRecorder.stop();

            const uri = audioRecorder.uri;

            if (!uri) {
                Alert.alert(
                    'Recording Error',
                    'No audio recording was created.'
                );
                return;
            }

            setMediaUri(uri);
            setMediaMime(
                Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4'
            );

            setMediaName(
                Platform.OS === 'web'
                    ? 'voice-message.webm'
                    : 'voice-message.m4a'
            );
        } catch (error) {
            console.error('Stop recording error:', error);
            Alert.alert(
                'Recording Error',
                'Could not stop recording.'
            );
        }
    };

    // Load messages for this conversation

    // Load messages and mark them as read only while this chat is open.

    useFocusEffect(
        useCallback(() => {
            if (!id) return;

            // Tell AppContext which conversation is currently open.
            setActiveConversation(id);

            // A reply selection belongs to one conversation only.
            setReplyingTo(null);
            setReactionMessageId(null);
            setLoading(true);

            let isActive = true;

            const fetchMessages = async () => {
                try {
                    const { data } = await api.get(
                        `/api/messages/conversations/${id}/messages`
                    );

                    if (!isActive) return;

                    if (data.success) {
                        setMessages(data.messages);
                        setLoading(false);

                        // Notify the sender that messages have been read.
                        sendWsEvent({
                            type: 'message_read',
                            conversationId: id,
                        });
                    }
                } catch (error) {
                    if (isActive) {
                        setLoading(false);
                        console.error('Fetch messages error:', error);
                    }
                }
            };

            fetchMessages();

            // Clear the active conversation when leaving this screen.
            return () => {
                isActive = false;
                setActiveConversation(null);
            };
        }, [id, setActiveConversation])
    );



    // Scroll to bottom when new messages arrive
    useEffect(() => {
        if (messages.length > 0) {
            setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
            }, 100);
        }
    }, [messages]);

    // Delete chat
    const deleteChat = () => {
        Alert.alert(
            'Delete Chat',
            'Delete this chat? This cannot be undone.',
            [
                {
                    text: 'Cancel',
                    style: 'cancel',
                },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const { data } = await api.delete(
                                `/api/messages/conversations/${selectedConversation?._id}`
                            );

                            if (data.success) {
                                setConversations((prev) =>
                                    prev.filter(
                                        (c) =>
                                            c._id !== selectedConversation?._id
                                    )
                                );

                                setSelectedConversation(null);
                                router.back();
                            }
                        } catch (error) {
                            Alert.alert(
                                'Error',
                                'Failed to delete chat'
                            );
                        }
                    },
                },
            ]
        );
    };

    // Pick image or video
    const pickMedia = async () => {
        const { status } =
            await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (status !== 'granted') {
            Alert.alert(
                'Permission needed',
                'Allow access to your photos to send media'
            );
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images', 'videos'],
            quality: 0.8,
        });

        if (!result.canceled && result.assets[0]) {
            const asset = result.assets[0];

            setMediaUri(asset.uri);
            setMediaMime(asset.mimeType || 'image/jpeg');

            setMediaName(
                asset.fileName ||
                (asset.mimeType?.startsWith('video')
                    ? 'video.mp4'
                    : 'photo.jpg')
            );
        }
    };

    // Typing indicator
    const handleTyping = (val: string) => {
        setText(val);

        const target = {
            receiverId: partner?._id,
        };

        if (!target.receiverId) return;

        sendWsEvent({
            type: 'typing',
            ...target,
            isTyping: true,
        });

        if (typingTimerRef.current) {
            clearTimeout(typingTimerRef.current);
        }

        typingTimerRef.current = setTimeout(() => {
            sendWsEvent({
                type: 'typing',
                ...target,
                isTyping: false,
            });
        }, 1500);
    };

    const typingEntries = Object.entries(typingUsers).filter(
        ([uid, isTyping]) => {
            if (!isTyping || uid === auth.user?._id) return false;
            return partner?._id === uid;
        }
    );

    // Open the reaction picker for the selected message.
    const handleMessageLongPress = useCallback((message: Message) => {
        setReactionMessageId(message._id);
    }, []);

    // Close reaction picker
    const closeReactionPicker = () => {
        setReactionMessageId(null);
    };

    // Reply to the message currently selected in the reaction menu.
    const handleReplySelected = () => {
        if (!selectedReactionMessage) return;

        setReplyingTo(selectedReactionMessage);
        closeReactionPicker();
    };

    // Start editing one of your own text messages.
    const handleEditSelected = () => {
        if (
            !selectedReactionMessage ||
            selectedReactionMessage.sender !== auth.user?._id ||
            !selectedReactionMessage.text?.trim()
        ) {
            return;
        }

        setEditingMessageId(selectedReactionMessage._id);
        setEditingText(selectedReactionMessage.text);
        closeReactionPicker();
    };

    // Close the edit dialog without saving.
    const cancelEdit = () => {
        if (savingEdit) return;

        setEditingMessageId(null);
        setEditingText('');
    };

    // Save the edited message through the existing backend endpoint.
    const saveEditedMessage = async () => {
        if (!editingMessageId) return;

        const updatedText = editingText.trim();

        if (!updatedText) {
            Alert.alert('Empty message', 'Message text cannot be empty.');
            return;
        }

        try {
            setSavingEdit(true);

            const { data } = await api.put<{
                success: boolean;
                message: Message;
            }>(`/api/messages/${editingMessageId}/edit`, {
                text: updatedText,
            });

            if (!data.success || !data.message) {
                throw new Error('The message could not be updated.');
            }

            setMessages((prev) =>
                prev.map((msg) =>
                    msg._id === editingMessageId
                        ? {
                            ...msg,
                            text: data.message.text ?? updatedText,
                            linkPreview: data.message.linkPreview,
                            isEdited: data.message.isEdited ?? true,
                            editedAt:
                                data.message.editedAt ??
                                new Date().toISOString(),
                        }
                        : msg
                )
            );

            setEditingMessageId(null);
            setEditingText('');
        } catch (error: any) {
            console.error('Edit message error:', error);

            Alert.alert(
                'Edit Error',
                error?.response?.data?.message ||
                error?.message ||
                'Failed to edit message.'
            );
        } finally {
            setSavingEdit(false);
        }
    };

    // Keep the reply preview short and readable.
    const getReplyPreviewText = (message: Message) => {
        if (message.text?.trim()) return message.text.trim();

        if (message.mediaType === 'image') return 'Photo';
        if (message.mediaType === 'video') return 'Video';
        if (message.mediaType === 'audio') return 'Voice message';

        if (message.linkPreview?.title) {
            return message.linkPreview.title;
        }

        if (message.linkPreview?.url) {
            return message.linkPreview.url;
        }

        return 'Message';
    };

    // Copy selected message
    const copySelectedMessage = async () => {
        if (!selectedReactionMessage) return;

        const value =
            selectedReactionMessage.text ||
            selectedReactionMessage.linkPreview?.url;

        if (!value) return;

        try {
            await Clipboard.setStringAsync(value);
            closeReactionPicker();
            Alert.alert('Copied', 'Message copied to clipboard.');
        } catch (error) {
            console.error('Copy failed:', error);
            Alert.alert(
                'Error',
                'Could not copy message to clipboard.'
            );
        }
    };

    // Add or remove a reaction
    const handleReactionPress = useCallback(async (
        messageId: string,
        emoji: string
    ) => {
        try {
            const { data } = await api.post(
                `/api/messages/${messageId}/reaction`,
                { emoji }
            );

            if (data.success) {
                setMessages((prev) =>
                    prev.map((msg) =>
                        msg._id === messageId ? data.message : msg
                    )
                );

                setReactionMessageId(null);

            }
        } catch (error: any) {
            console.error('Reaction error:', error);

            Alert.alert(
                'Reaction Error',
                error?.response?.data?.message ||
                'Could not update reaction.'
            );
        }
    }, []);


    // Render each message using a stable callback.
    // This helps memoized Bubble components avoid unnecessary renders.
    const renderMessage = useCallback(
        ({ item: msg, index }: { item: Message; index: number }) => {
            const isMine = msg.sender === auth.user?._id;

            const prev = messages[index - 1];

            const showGap = !prev || prev.sender !== msg.sender;

            return (
                <View
                    style={
                        showGap && index > 0
                            ? { marginTop: 10 }
                            : {}
                    }
                >
                    <Bubble
                        msg={msg}
                        isMine={isMine}
                        onLongPress={handleMessageLongPress}
                        onReactionPress={handleReactionPress}
                    />
                </View>
            );
        },
        [
            messages,
            auth.user?._id,
            handleMessageLongPress,
            handleReactionPress,
        ]
    );


    // Send message
    const send = async () => {
        if ((!text.trim() && !mediaUri) || !selectedConversation) {
            return;
        }

        try {
            setSending(true);

            const formData = new FormData();

            formData.append('receiverId', partner!._id);

            if (replyingTo?._id) {
                formData.append('replyTo', replyingTo._id);
            }

            if (text.trim()) {
                formData.append('text', text.trim());
            }

            if (mediaUri) {
                formData.append(
                    'file',
                    {
                        uri: mediaUri,
                        type: mediaMime,
                        name: mediaName,
                    } as any
                );
            }

            const { data } = await api.post<{
                success: boolean;
                message: Message;
            }>('/api/messages/send', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });

            if (data.success) {
                const sentMessage: Message = {
                    ...data.message,
                    replyTo: replyingTo
                        ? {
                            _id: replyingTo._id,
                            sender: replyingTo.sender,
                            text: replyingTo.text,
                            mediaUrl: replyingTo.mediaUrl,
                            mediaType: replyingTo.mediaType,
                        }
                        : undefined,
                };

                setMessages((prev) => [...prev, sentMessage]);


                setConversations((prev) => {
                    const updatedAt =
                        sentMessage.createdAt || new Date().toISOString();

                    const updated = prev.map((convo) =>
                        convo._id === sentMessage.conversationId
                            ? {
                                ...convo,
                                lastMessage: sentMessage,
                                updatedAt,
                            }
                            : convo
                    );

                    return updated.sort(
                        (a, b) =>
                            new Date(b.updatedAt).getTime() -
                            new Date(a.updatedAt).getTime()
                    );
                });


                const target = {
                    receiverId: partner!._id,
                };

                sendWsEvent({
                    type: 'message',
                    ...target,
                    payload: sentMessage,
                });

                setText('');
                setMediaUri(null);
                setReplyingTo(null);
            }
        } catch (err: any) {
            Alert.alert(
                'Error',
                err?.response?.data?.message ||
                'Failed to send message'
            );
        } finally {
            setSending(false);
        }
    };

    if (!selectedConversation) {
        return (
            <SafeAreaView style={styles.safe}>
                <TouchableOpacity
                    onPress={() => router.back()}
                    style={styles.backBtn}
                >
                    <Ionicons
                        name="chevron-back"
                        size={24}
                        color={Colors.onSurface}
                    />
                </TouchableOpacity>

                <View style={styles.emptyState}>
                    <Ionicons
                        name="chatbubble-ellipses-outline"
                        size={52}
                        color={Colors.outlineVariant}
                    />
                    <Text style={styles.emptyText}>
                        Conversation not found
                    </Text>
                </View>
            </SafeAreaView>
        );
    }

    const headerName = partner!.name;
    const headerAvatar = partner!.avatar;

    const headerSub = partner?.isOnline
        ? 'Online'
        : partner?.lastSeen
            ? `Last seen ${formatTime(partner.lastSeen)}`
            : 'Offline';


    return (
        <SafeAreaView
            style={styles.safe}
            edges={['top', 'bottom']}
        >
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    onPress={() => router.back()}
                    style={styles.backBtn}
                >
                    <Ionicons
                        name="chevron-back"
                        size={24}
                        color={Colors.onSurface}
                    />
                </TouchableOpacity>

                <Avatar
                    name={headerName}
                    src={headerAvatar}
                    size={40}
                    online={partner!.isOnline}
                />

                <View style={styles.headerInfo}>
                    <Text
                        style={styles.headerName}
                        numberOfLines={1}
                    >
                        {headerName}
                        <Text style={styles.headerSub}>
                            @{partner?.handle}
                        </Text>
                    </Text>

                    <Text
                        style={[
                            styles.headerSub,
                            partner?.isOnline && {
                                color: Colors.online,
                            },
                        ]}
                    >
                        {headerSub}
                    </Text>
                </View>

                <View style={styles.headerActions}>
                    <TouchableOpacity style={styles.backBtn}>
                        <Ionicons
                            name="call-outline"
                            size={20}
                            color={Colors.onSurfaceVariant}
                        />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.backBtn}>
                        <Ionicons
                            name="videocam-outline"
                            size={20}
                            color={Colors.onSurfaceVariant}
                        />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.backBtn}
                        onPress={deleteChat}
                    >
                        <Ionicons
                            name="trash-outline"
                            size={20}
                            color={Colors.onSurfaceVariant}
                        />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Main chat */}
            <KeyboardAvoidingView
                style={styles.kav}
                behavior={
                    Platform.OS === 'ios' ? 'padding' : 'height'
                }
                keyboardVerticalOffset={
                    Platform.OS === 'ios' ? 90 : 0
                }
            >
                {/* Messages */}
                {loading ? (
                    <ActivityIndicator
                        style={{ flex: 1 }}
                        color={Colors.primary}
                    />
                ) : (

                    <FlatList
                        data={messages}
                        ref={flatListRef}
                        keyExtractor={(m) => m._id}
                        contentContainerStyle={styles.messageList}
                        renderItem={renderMessage}

                        // Track whether the user is close to the latest message.
                        // Track whether the user is actually near the latest message.
                        onScroll={(event) => {
                            const { contentOffset, contentSize, layoutMeasurement } =
                                event.nativeEvent;

                            const distanceFromBottom =
                                contentSize.height -
                                layoutMeasurement.height -
                                contentOffset.y;

                            isNearBottomRef.current = distanceFromBottom <= 60;
                        }}
                        scrollEventThrottle={16}

                        /// Scroll only when new messages are added and the user
                        // was already near the bottom before the update.
                        onContentSizeChange={() => {
                            const hasNewMessages =
                                messages.length > previousMessageCountRef.current;

                            if (hasNewMessages && isNearBottomRef.current) {
                                flatListRef.current?.scrollToEnd({
                                    animated: false,
                                });
                            }

                            // Keep track of the latest message count.
                            previousMessageCountRef.current = messages.length;
                        }}
                    />

                )}

                {/* Typing indicator */}
                {typingEntries.length > 0 && (
                    <View style={styles.typingRow}>
                        {typingEntries.map(([uid]) => {
                            const u =
                                users.find((x) => x._id === uid) ||
                                partner;

                            return (
                                <Text
                                    key={uid}
                                    style={styles.typingText}
                                >
                                    {u?.name || 'Someone'} is typing...
                                </Text>
                            );
                        })}
                    </View>
                )}

                {/* Input bar */}
                <View style={styles.inputBar}>
                    {/* Reply preview */}
                    {replyingTo && (
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                marginHorizontal: 10,
                                marginBottom: 8,
                                paddingVertical: 8,
                                paddingHorizontal: 10,
                                borderLeftWidth: 3,
                                borderLeftColor: Colors.primary,
                                borderRadius: 8,
                                backgroundColor: 'rgba(0,0,0,0.045)',
                            }}
                        >
                            <View style={{ flex: 1, gap: 2 }}>
                                <Text
                                    style={{
                                        color: Colors.primary,
                                        fontSize: 12,
                                        fontWeight: '700',
                                    }}
                                >
                                    Replying to {replyingTo.sender === auth.user?._id ? 'yourself' : partner?.name || 'message'}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={{
                                        color: Colors.onSurfaceVariant,
                                        fontSize: 13,
                                    }}
                                >
                                    {getReplyPreviewText(replyingTo)}
                                </Text>
                            </View>

                            <TouchableOpacity
                                onPress={() => setReplyingTo(null)}
                                hitSlop={8}
                                style={{ padding: 4, marginLeft: 8 }}
                            >
                                <Ionicons
                                    name="close-circle"
                                    size={20}
                                    color={Colors.onSurfaceVariant}
                                />
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Media preview */}
                    {mediaUri && (
                        <View style={styles.mediaPreview}>
                            {mediaMime.startsWith('audio/') ? (
                                <VoicePreview uri={mediaUri} />
                            ) : (
                                <Image
                                    source={{ uri: mediaUri }}
                                    style={styles.mediaThumb}
                                />
                            )}

                            <TouchableOpacity
                                onPress={() => setMediaUri(null)}
                                style={styles.mediaRemove}
                            >
                                <Ionicons
                                    name="close-circle"
                                    size={20}
                                    color="#fff"
                                />
                            </TouchableOpacity>
                        </View>
                    )}

                    <View style={styles.inputRow}>
                        <TouchableOpacity
                            style={styles.attachBtn}
                            onPress={pickMedia}
                        >
                            <Ionicons
                                name="image-outline"
                                size={22}
                                color={Colors.onSurfaceVariant}
                            />
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.attachBtn}
                            onPress={
                                recorderState.isRecording
                                    ? stopRecording
                                    : startRecording
                            }
                            disabled={sending}
                        >
                            <Ionicons
                                name={
                                    recorderState.isRecording
                                        ? 'stop-circle-outline'
                                        : 'mic-outline'
                                }
                                size={22}
                                color={
                                    recorderState.isRecording
                                        ? Colors.error
                                        : Colors.onSurfaceVariant
                                }
                            />
                        </TouchableOpacity>

                        {recorderState.isRecording && (
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 8,
                                    padding: 8,
                                }}
                            >
                                <View
                                    style={{
                                        width: 9,
                                        height: 9,
                                        borderRadius: 5,
                                        backgroundColor: 'red',
                                    }}
                                />

                                <Text
                                    style={{
                                        color: Colors.error,
                                        fontWeight: '600',
                                    }}
                                >
                                    Recording
                                </Text>

                                <Text style={{ color: Colors.onSurface }}>
                                    {Math.floor(
                                        recorderState.durationMillis /
                                        1000 /
                                        60
                                    )
                                        .toString()
                                        .padStart(2, '0')}
                                    :
                                    {Math.floor(
                                        (recorderState.durationMillis /
                                            1000) %
                                        60
                                    )
                                        .toString()
                                        .padStart(2, '0')}
                                </Text>
                            </View>
                        )}

                        <TextInput
                            style={styles.textInput}
                            value={text}
                            onChangeText={handleTyping}
                            placeholder="Message..."
                            placeholderTextColor={Colors.outlineVariant}
                            multiline
                            maxLength={2000}
                        />

                        <TouchableOpacity
                            disabled={
                                (!text.trim() && !mediaUri) || sending
                            }
                            activeOpacity={0.85}
                            onPress={send}
                        >
                            <LinearGradient
                                colors={[
                                    Colors.primary,
                                    Colors.primaryContainer,
                                ]}
                                style={[
                                    styles.sendBtn,
                                    !text.trim() &&
                                    !mediaUri &&
                                    styles.sendBtnDisabled,
                                ]}
                            >
                                {sending ? (
                                    <ActivityIndicator
                                        color="#fff"
                                        size="small"
                                    />
                                ) : (
                                    <Ionicons
                                        name="send"
                                        size={16}
                                        color="#fff"
                                    />
                                )}
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoidingView>

            {/* Floating reaction picker - does not change chat layout */}
            <Modal
                transparent
                visible={!!reactionMessageId}
                animationType="fade"
                onRequestClose={closeReactionPicker}
            >
                <View
                    style={{
                        flex: 1,
                        justifyContent: 'flex-end',
                        paddingHorizontal: 16,
                        paddingBottom: 24,
                    }}
                >
                    <Pressable
                        onPress={closeReactionPicker}
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: 'rgba(0,0,0,0.25)',
                        }}
                    />

                    <View
                        style={{
                            backgroundColor: '#FFFFFF',
                            borderRadius: 22,
                            paddingVertical: 14,
                            paddingHorizontal: 12,
                            elevation: 8,
                            shadowColor: '#000',
                            shadowOpacity: 0.18,
                            shadowRadius: 12,
                            shadowOffset: {
                                width: 0,
                                height: 4,
                            },
                        }}
                    >
                        <View
                            style={{
                                flexDirection: 'row',
                                justifyContent: 'space-around',
                                alignItems: 'center',
                            }}
                        >
                            {reactionEmojis.map((emoji) => (
                                <TouchableOpacity
                                    key={emoji}
                                    onPress={() => {
                                        if (reactionMessageId) {
                                            handleReactionPress(
                                                reactionMessageId,
                                                emoji
                                            );
                                        }

                                    }}
                                    style={{
                                        padding: 6,
                                    }}
                                >
                                    <Text style={{ fontSize: 27 }}>
                                        {emoji}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <View
                            style={{
                                flexDirection: 'row',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginTop: 10,
                                paddingTop: 10,
                                borderTopWidth: 1,
                                borderTopColor: '#EEEEEE',
                            }}
                        >
                            {selectedReactionMessage && (
                                <TouchableOpacity
                                    onPress={handleReplySelected}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: 6,
                                    }}
                                >
                                    <Ionicons
                                        name="arrow-undo-outline"
                                        size={18}
                                        color={Colors.onSurface}
                                    />
                                    <Text
                                        style={{
                                            color: Colors.onSurface,
                                            fontWeight: '600',
                                        }}
                                    >
                                        Reply
                                    </Text>
                                </TouchableOpacity>
                            )}

                            {(
                                selectedReactionMessage?.text ||
                                selectedReactionMessage?.linkPreview?.url
                            ) ? (
                                <TouchableOpacity
                                    onPress={copySelectedMessage}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: 6,
                                    }}
                                >
                                    <Ionicons
                                        name="copy-outline"
                                        size={18}
                                        color={Colors.onSurface}
                                    />
                                    <Text
                                        style={{
                                            color: Colors.onSurface,
                                            fontWeight: '600',
                                        }}
                                    >
                                        Copy
                                    </Text>
                                </TouchableOpacity>
                            ) : (
                                <View />
                            )}

                            {selectedReactionMessage?.sender === auth.user?._id &&
                                selectedReactionMessage?.text?.trim() ? (
                                <TouchableOpacity
                                    onPress={handleEditSelected}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: 6,
                                    }}
                                >
                                    <Ionicons
                                        name="create-outline"
                                        size={18}
                                        color={Colors.onSurface}
                                    />
                                    <Text
                                        style={{
                                            color: Colors.onSurface,
                                            fontWeight: '600',
                                        }}
                                    >
                                        Edit
                                    </Text>
                                </TouchableOpacity>
                            ) : (
                                <View />
                            )}

                            <TouchableOpacity
                                onPress={closeReactionPicker}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                    padding: 6,
                                }}
                            >
                                <Ionicons
                                    name="close-circle-outline"
                                    size={19}
                                    color={Colors.onSurfaceVariant}
                                />
                                <Text
                                    style={{
                                        color: Colors.onSurfaceVariant,
                                    }}
                                >
                                    Close
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Edit message dialog */}
            <Modal
                transparent
                visible={!!editingMessageId}
                animationType="fade"
                onRequestClose={cancelEdit}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={{
                        flex: 1,
                        justifyContent: 'center',
                        paddingHorizontal: 20,
                        backgroundColor: 'rgba(0,0,0,0.35)',
                    }}
                >
                    <Pressable
                        onPress={cancelEdit}
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                        }}
                    />

                    <View
                        style={{
                            backgroundColor: '#FFFFFF',
                            borderRadius: 18,
                            padding: 18,
                            elevation: 8,
                            shadowColor: '#000',
                            shadowOpacity: 0.18,
                            shadowRadius: 12,
                            shadowOffset: {
                                width: 0,
                                height: 4,
                            },
                        }}
                    >
                        <Text
                            style={{
                                color: Colors.onSurface,
                                fontSize: 17,
                                fontWeight: '700',
                                marginBottom: 12,
                            }}
                        >
                            Edit message
                        </Text>

                        <TextInput
                            value={editingText}
                            onChangeText={setEditingText}
                            placeholder="Edit your message..."
                            placeholderTextColor={Colors.outlineVariant}
                            multiline
                            maxLength={2000}
                            autoFocus
                            textAlignVertical="top"
                            editable={!savingEdit}
                            style={{
                                minHeight: 100,
                                maxHeight: 180,
                                borderWidth: 1,
                                borderColor: Colors.outlineVariant,
                                borderRadius: 10,
                                padding: 12,
                                color: Colors.onSurface,
                                fontSize: 15,
                            }}
                        />

                        <View
                            style={{
                                flexDirection: 'row',
                                justifyContent: 'flex-end',
                                alignItems: 'center',
                                gap: 12,
                                marginTop: 16,
                            }}
                        >
                            <TouchableOpacity
                                onPress={cancelEdit}
                                disabled={savingEdit}
                                style={{ paddingVertical: 10, paddingHorizontal: 12 }}
                            >
                                <Text
                                    style={{
                                        color: Colors.onSurfaceVariant,
                                        fontWeight: '600',
                                    }}
                                >
                                    Cancel
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={saveEditedMessage}
                                disabled={savingEdit || !editingText.trim()}
                                activeOpacity={0.85}
                                style={{
                                    backgroundColor:
                                        savingEdit || !editingText.trim()
                                            ? Colors.outlineVariant
                                            : Colors.primary,
                                    borderRadius: 9,
                                    paddingVertical: 10,
                                    paddingHorizontal: 16,
                                    minWidth: 76,
                                    alignItems: 'center',
                                }}
                            >
                                {savingEdit ? (
                                    <ActivityIndicator color="#FFFFFF" size="small" />
                                ) : (
                                    <Text
                                        style={{
                                            color: '#FFFFFF',
                                            fontWeight: '700',
                                        }}
                                    >
                                        Save
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </SafeAreaView>
    );
}

function VoicePreview({ uri }: { uri: string }) {
    const player = useAudioPlayer(uri, {
        downloadFirst: true,
    });

    const status = useAudioPlayerStatus(player);

    const handlePlay = async () => {
        if (status.playing) {
            player.pause();
            return;
        }

        if (
            status.duration > 0 &&
            status.currentTime >= status.duration
        ) {
            await player.seekTo(0);
        }

        player.play();
    };

    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                padding: 8,
                gap: 8,
            }}
        >
            <TouchableOpacity onPress={handlePlay}>
                <Ionicons
                    name={
                        status.playing
                            ? 'pause-circle'
                            : 'play-circle'
                    }
                    size={32}
                    color={Colors.primary}
                />
            </TouchableOpacity>

            <Text style={{ color: Colors.onSurface }}>
                {status.isLoaded
                    ? `${Math.floor(status.currentTime)}s / ${Math.floor(status.duration)}s`
                    : 'Voice message ready to send'}
            </Text>
        </View>
    );
}
