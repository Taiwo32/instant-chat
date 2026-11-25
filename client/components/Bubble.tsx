
import { View, Text, TouchableOpacity, Image, Linking, Pressable, } from 'react-native';
import React, { useState, memo } from 'react';
import { Message } from '@/types';
import { styles } from '@/assets/styles/Bubble.styles';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/constants/Colors';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { formatTime } from '@/utils/formatTime';
import { Ionicons } from '@expo/vector-icons';

interface BubbleProps {
    msg: Message;
    isMine: boolean;
    onLongPress: (message: Message) => void;
    onReactionPress: (messageId: string, emoji: string) => void;
}

function Bubble({
    msg,
    isMine,
    onLongPress,
    onReactionPress,
}: BubbleProps) {
    const content = (
        <BubbleContent
            msg={msg}
            isMine={isMine}
            onLongPress={onLongPress}
            onReactionPress={onReactionPress}
        />
    );

    return (
        <View style={[styles.row, isMine ? styles.rowMe : styles.rowThem]}>
            {isMine ? (
                <LinearGradient
                    colors={[Colors.primary, Colors.primaryContainer]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.bubble, styles.bubbleMe]}
                >
                    {content}
                </LinearGradient>
            ) : (
                <View style={[styles.bubble, styles.bubbleThem]}>
                    {content}
                </View>
            )}
        </View>
    );
}

function BubbleContent({
    msg,
    isMine,
    onLongPress,
    onReactionPress,
}: {
    msg: Message;
    isMine: boolean;
    onLongPress: (message: Message) => void;
    onReactionPress: (messageId: string, emoji: string) => void;
}) {
    const replySenderLabel = msg.replyTo
        ? msg.replyTo.sender === msg.sender
            ? (isMine ? 'You' : 'Them')
            : (isMine ? 'Them' : 'You')
        : '';

    const replyPreviewText = msg.replyTo
        ? msg.replyTo.text?.trim() ||
        (msg.replyTo.mediaType === 'image'
            ? '📷 Photo'
            : msg.replyTo.mediaType === 'video'
                ? '🎥 Video'
                : msg.replyTo.mediaType === 'audio'
                    ? '🎤 Voice message'
                    : 'Message')
        : '';

    return (
        <Pressable
            onLongPress={() => onLongPress(msg)}
            delayLongPress={350}
        >
            <View>

                {/* Reply preview */}
                {msg.replyTo && (
                    <View
                        style={{
                            marginBottom: 8,
                            paddingVertical: 7,
                            paddingHorizontal: 9,
                            borderLeftWidth: 3,
                            borderLeftColor: isMine
                                ? '#FFFFFF'
                                : Colors.primary,
                            borderRadius: 6,
                            backgroundColor: isMine
                                ? 'rgba(0,0,0,0.12)'
                                : 'rgba(0,0,0,0.05)',
                        }}
                    >
                        <Text
                            style={{
                                fontSize: 11,
                                fontWeight: '700',
                                color: isMine
                                    ? '#FFFFFF'
                                    : Colors.primary,
                                marginBottom: 3,
                            }}
                        >
                            {replySenderLabel}
                        </Text>

                        <Text
                            numberOfLines={2}
                            style={{
                                fontSize: 12,
                                color: isMine
                                    ? '#EEEEEE'
                                    : Colors.onSurfaceVariant,
                            }}
                        >
                            {replyPreviewText}
                        </Text>
                    </View>
                )}

                {/* Media */}


                {/* Original status preview for a status reply */}
                {msg.statusReply && (
                    <View
                        style={{
                            marginBottom: 8,
                            padding: 8,
                            borderRadius: 8,
                            backgroundColor: isMine
                                ? 'rgba(0,0,0,0.12)'
                                : 'rgba(0,0,0,0.05)',
                        }}
                    >
                        <Text
                            style={{
                                fontSize: 11,
                                fontWeight: '700',
                                color: isMine ? '#FFFFFF' : Colors.primary,
                                marginBottom: 6,
                            }}
                        >
                            Replying to status
                        </Text>

                        {/* Display the original image status */}
                        {msg.statusReply.mediaType === 'image' &&
                            msg.statusReply.mediaUrl && (
                                <Image
                                    source={{ uri: msg.statusReply.mediaUrl }}
                                    style={{
                                        width: 190,
                                        height: 150,
                                        borderRadius: 7,
                                    }}
                                    resizeMode="cover"
                                />
                            )}

                        {/* Display text status content */}
                        {msg.statusReply.mediaType === 'text' &&
                            msg.statusReply.content && (
                                <Text
                                    style={{
                                        color: isMine ? '#FFFFFF' : Colors.onSurface,
                                        fontSize: 13,
                                    }}
                                >
                                    {msg.statusReply.content}
                                </Text>
                            )}

                        {/* Display video status information */}
                        {msg.statusReply.mediaType === 'video' && (
                            <Text
                                style={{
                                    color: isMine ? '#FFFFFF' : Colors.onSurface,
                                    fontSize: 13,
                                }}
                            >
                                🎥 Video status
                            </Text>
                        )}

                        {/* Display the original status caption */}
                        {msg.statusReply.caption && (
                            <Text
                                style={{
                                    color: isMine ? '#EEEEEE' : Colors.onSurfaceVariant,
                                    fontSize: 12,
                                    marginTop: 5,
                                }}
                            >
                                {msg.statusReply.caption}
                            </Text>
                        )}
                    </View>
                )}

                {msg.mediaUrl && (
                    <View style={styles.mediaWrapper}>
                        {msg.mediaType === 'image' ? (
                            <TouchableOpacity
                                onPress={() => Linking.openURL(msg.mediaUrl!)}
                            >
                                <Image
                                    source={{ uri: msg.mediaUrl }}
                                    style={styles.mediaImage}
                                    resizeMode="cover"
                                />
                            </TouchableOpacity>
                        ) : msg.mediaType === 'audio' ? (
                            <AudioPlayer uri={msg.mediaUrl!} />
                        ) : (
                            <VideoPlayer
                                uri={msg.mediaUrl!}
                                style={styles.mediaVideo}
                            />
                        )}
                    </View>
                )}

                {/* Message text */}
                {msg.text && (
                    <Text
                        style={[
                            styles.msgText,
                            isMine ? styles.msgTextMe : styles.msgTextThem,
                        ]}
                    >
                        {msg.text}
                    </Text>
                )}

                {/* Link preview */}
                {msg.linkPreview?.url && (
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                            const url = msg.linkPreview?.url;

                            if (url && /^https?:\/\//i.test(url)) {
                                Linking.openURL(url).catch((error) => {
                                    console.error('Failed to open link:', error);
                                });
                            }
                        }}
                        style={{
                            marginTop: 8,
                            borderRadius: 10,
                            overflow: 'hidden',
                            backgroundColor: isMine
                                ? 'rgba(255,255,255,0.12)'
                                : '#F0F0F0',
                        }}
                    >
                        {msg.linkPreview.image && (
                            <Image
                                source={{ uri: msg.linkPreview.image }}
                                style={{
                                    width: '100%',
                                    height: 130,
                                }}
                                resizeMode="cover"
                            />
                        )}

                        <View style={{ padding: 10, gap: 4 }}>
                            <Text
                                numberOfLines={2}
                                style={{
                                    fontWeight: '700',
                                    color: isMine
                                        ? '#FFFFFF'
                                        : Colors.onSurface,
                                }}
                            >
                                {msg.linkPreview.title ||
                                    msg.linkPreview.siteName}
                            </Text>

                            {msg.linkPreview.description && (
                                <Text
                                    numberOfLines={2}
                                    style={{
                                        fontSize: 12,
                                        color: isMine
                                            ? '#EEEEEE'
                                            : Colors.onSurfaceVariant,
                                    }}
                                >
                                    {msg.linkPreview.description}
                                </Text>
                            )}

                            <Text
                                numberOfLines={1}
                                style={{
                                    fontSize: 11,
                                    color: isMine
                                        ? '#EEEEEE'
                                        : Colors.onSurfaceVariant,
                                }}
                            >
                                {msg.linkPreview.siteName}
                            </Text>
                        </View>
                    </TouchableOpacity>
                )}

                {/* Message reactions */}
                {msg.reactions && msg.reactions.length > 0 && (
                    <View
                        style={{
                            flexDirection: 'row',
                            flexWrap: 'wrap',
                            gap: 6,
                            marginTop: 6,
                        }}
                    >
                        {Object.entries(
                            msg.reactions.reduce<Record<string, number>>(
                                (acc, reaction) => {
                                    acc[reaction.emoji] =
                                        (acc[reaction.emoji] || 0) + 1;
                                    return acc;
                                },
                                {}
                            )
                        ).map(([emoji, count]) => (
                            <TouchableOpacity
                                key={emoji}
                                onPress={() =>
                                    onReactionPress(msg._id, emoji)
                                }
                                style={{
                                    backgroundColor: 'rgba(128,128,128,0.15)',
                                    borderRadius: 14,
                                    paddingHorizontal: 9,
                                    paddingVertical: 4,
                                }}
                            >
                                <Text>
                                    {emoji} {count}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                {/* Message time and read status */}
                <View
                    style={[
                        styles.footer,
                        isMine ? styles.footerRight : styles.footerLeft,
                    ]}
                >
                    {msg.isEdited && (
                        <Text
                            style={{
                                fontSize: 10,
                                fontStyle: 'italic',
                                color: isMine
                                    ? '#EEEEEE'
                                    : Colors.onSurfaceVariant,
                            }}
                        >
                            Edited
                        </Text>
                    )}

                    <Text
                        style={[
                            styles.timeText,
                            isMine ? styles.timeMe : styles.timeThem,
                        ]}
                    >
                        {formatTime(msg.createdAt)}
                    </Text>

                    {isMine && (
                        <Ionicons
                            name={
                                msg.read
                                    ? 'checkmark-done'
                                    : 'checkmark'
                            }
                            size={12}
                            color={
                                msg.read
                                    ? Colors.onPrimary
                                    : `${Colors.onPrimary}88`
                            }
                        />
                    )}
                </View>
            </View>
        </Pressable>
    );
}

function AudioPlayer({ uri }: { uri: string }) {
    const player = useAudioPlayer(uri, {
        downloadFirst: true,
        updateInterval: 250,
    });

    const status = useAudioPlayerStatus(player);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [waveformWidth, setWaveformWidth] = useState(0);
    const [isSeeking, setIsSeeking] = useState(false);
    const [seekProgress, setSeekProgress] = useState(0);

    // Decorative waveform bars. These are not extracted from the audio file.
    const waveformBars = [
        9, 15, 22, 13, 27, 18, 31, 21, 12, 25,
        17, 29, 14, 23, 32, 19, 11, 26, 16, 30,
        20, 12, 24, 17, 28, 14, 22, 10, 19, 27,
        15, 23, 12, 30, 18, 25,
    ];

    const changePlaybackRate = () => {
        const nextRate =
            playbackRate === 1
                ? 1.5
                : playbackRate === 1.5
                    ? 2
                    : 1;

        player.setPlaybackRate(nextRate);
        setPlaybackRate(nextRate);
    };

    const progress =
        status.duration > 0
            ? Math.min(status.currentTime / status.duration, 1)
            : 0;

    const displayedProgress = isSeeking ? seekProgress : progress;

    const handlePlayPause = async () => {
        if (status.playing) {
            player.pause();
        } else {
            if (
                status.duration > 0 &&
                status.currentTime >= status.duration
            ) {
                await player.seekTo(0);
            }

            player.play();
        }
    };

    const getProgressFromEvent = (event: any) => {
        if (!waveformWidth || status.duration <= 0) return null;

        const locationX = event.nativeEvent.locationX;
        return Math.max(0, Math.min(locationX / waveformWidth, 1));
    };

    const updateSeekPreview = (event: any) => {
        const nextProgress = getProgressFromEvent(event);
        if (nextProgress === null) return;

        setIsSeeking(true);
        setSeekProgress(nextProgress);
    };

    const finishSeeking = async (event: any) => {
        const nextProgress = getProgressFromEvent(event);
        setIsSeeking(false);

        if (nextProgress === null) return;

        try {
            await player.seekTo(nextProgress * status.duration);
        } catch (error) {
            console.error('Audio seek failed:', error);
        }
    };

    const formatAudioTime = (seconds: number) => {
        if (!Number.isFinite(seconds) || seconds < 0) return '0:00';

        const totalSeconds = Math.floor(seconds);
        const minutes = Math.floor(totalSeconds / 60);
        const remainingSeconds = totalSeconds % 60;

        return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
    };

    return (
        <View style={{ width: 240, padding: 8, gap: 8 }}>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                }}
            >
                <TouchableOpacity onPress={handlePlayPause}>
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

                <Text style={{ flex: 1, fontSize: 12 }}>
                    {status.isLoaded
                        ? `${formatAudioTime(status.currentTime)} / ${formatAudioTime(status.duration)}`
                        : 'Voice message'}
                </Text>

                <TouchableOpacity
                    onPress={changePlaybackRate}
                    style={{
                        paddingHorizontal: 6,
                        paddingVertical: 4,
                    }}
                >
                    <Text
                        style={{
                            color: Colors.primary,
                            fontWeight: '600',
                        }}
                    >
                        {playbackRate}×
                    </Text>
                </TouchableOpacity>
            </View>

            <View
                onLayout={(event) => {
                    setWaveformWidth(event.nativeEvent.layout.width);
                }}
                onStartShouldSetResponder={() => status.duration > 0}
                onMoveShouldSetResponder={() => status.duration > 0}
                onResponderGrant={updateSeekPreview}
                onResponderMove={updateSeekPreview}
                onResponderRelease={finishSeeking}
                onResponderTerminate={() => setIsSeeking(false)}
                style={{
                    height: 38,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 3,
                    paddingVertical: 2,
                }}
            >
                {waveformBars.map((barHeight, index) => {
                    const barProgress = (index + 1) / waveformBars.length;
                    const isPlayed = barProgress <= displayedProgress;

                    return (
                        <View
                            key={index}
                            style={{
                                flex: 1,
                                height: barHeight,
                                borderRadius: 3,
                                backgroundColor: isPlayed
                                    ? Colors.primary
                                    : '#BFC4CC',
                            }}
                        />
                    );
                })}
            </View>
        </View>
    );
}

function VideoPlayer({
    uri,
    style,
}: {
    uri: string;
    style?: any;
}) {
    const player = useVideoPlayer({ uri }, (p) => {
        p.loop = false;
    });

    return <VideoView player={player} style={style} />;
}

// Prevent unnecessary re-renders of unchanged chat messages.
export default memo(Bubble);
