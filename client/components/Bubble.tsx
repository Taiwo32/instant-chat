import { View, Text, TouchableOpacity, Image, Linking } from 'react-native'
import React, { useState } from 'react'
import { Message } from '@/types'
import { styles } from '@/assets/styles/Bubble.styles';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/constants/Colors';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { formatTime } from '@/utils/formatTime';
import { Ionicons } from '@expo/vector-icons';


interface BubbleProps {
    msg: Message;
    isMine: boolean
}



export default function Bubble({ msg, isMine }: BubbleProps) {

    const content = <BubbleContent msg={msg} isMine={isMine} />;

    return (
        <View style={[styles.row, isMine ? styles.rowMe : styles.rowThem]}>
            {isMine ? (
                <LinearGradient colors={[Colors.primary, Colors.primaryContainer]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.bubble, styles.bubbleMe]}>
                    {content}
                </LinearGradient>
            ) : (
                <View style={[styles.bubble, styles.bubbleThem]}>
                    {content}
                </View>
            )}
        </View>
    )
}


function BubbleContent({ msg, isMine }: { msg: Message; isMine: boolean }) {
    return (
        <View>
            {msg.mediaUrl && (
                <View style={styles.mediaWrapper}>
                    {msg.mediaType === 'image' ? (
                        <TouchableOpacity onPress={() => Linking.openURL(msg.mediaUrl!)}>
                            <Image source={{ uri: msg.mediaUrl }} style={styles.mediaImage} resizeMode='cover' />
                        </TouchableOpacity>
                    ) : msg.mediaType === 'audio' ? (
                        <AudioPlayer uri={msg.mediaUrl!} />
                    ) : (
                        <VideoPlayer uri={msg.mediaUrl!} style={styles.mediaVideo} />
                    )}
                </View>
            )}

            {msg.text && <Text style={[styles.msgText, isMine ? styles.msgTextMe : styles.msgTextThem]}>{msg.text}</Text>}

            <View style={[styles.footer, isMine ? styles.footerRight : styles.footerLeft]}>
                <Text style={[styles.timeText, isMine ? styles.timeMe : styles.timeThem]}>{formatTime(msg.createdAt)}</Text>

                {isMine && (
                    <Ionicons name={msg.read ? 'checkmark-done' : 'checkmark'} size={12} color={msg.read ? Colors.onPrimary : `${Colors.onPrimary}88`} />
                )}
            </View>
        </View>
    )
}



function AudioPlayer({ uri }: { uri: string }) {
    const player = useAudioPlayer(uri, {
        downloadFirst: true,
        updateInterval: 250,
    });

    const status = useAudioPlayerStatus(player);
    const [playbackRate, setPlaybackRate] = useState(1);

    const changePlaybackRate = () => {
        const nextRate =
            playbackRate === 1 ? 1.5 :
            playbackRate === 1.5 ? 2 : 1;

        player.setPlaybackRate(nextRate);
        setPlaybackRate(nextRate);
    };

    const progress =
        status.duration > 0
            ? Math.min(status.currentTime / status.duration, 1)
            : 0;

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

    const seekAudio = async (event: any) => {
        if (status.duration <= 0) return;

        const { locationX } = event.nativeEvent;
        const width = event.currentTarget?.clientWidth;

        if (!width || width <= 0) return;

        const nextTime = Math.max(
            0,
            Math.min(locationX / width, 1)
        ) * status.duration;

        await player.seekTo(nextTime);
    };

    return (
        <View style={{ width: 220, padding: 8, gap: 8 }}>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                }}
            >
                <TouchableOpacity onPress={handlePlayPause}>
                    <Ionicons
                        name={status.playing ? 'pause-circle' : 'play-circle'}
                        size={32}
                        color={Colors.primary}
                    />
                </TouchableOpacity>

                <Text>
                    {status.isLoaded
                        ? `${Math.floor(status.currentTime)}s / ${Math.floor(status.duration)}s`
                        : 'Voice message'}
                </Text>

                <TouchableOpacity
                    onPress={changePlaybackRate}
                    style={{ paddingHorizontal: 6, paddingVertical: 4 }}
                >
                    <Text style={{ color: Colors.primary, fontWeight: '600' }}>
                        {playbackRate}×
                    </Text>
                </TouchableOpacity>
            </View>

            <View
                onStartShouldSetResponder={() => true}
                onResponderRelease={seekAudio}
                style={{
                    height: 6,
                    backgroundColor: '#D8D8D8',
                    borderRadius: 3,
                    overflow: 'hidden',
                }}
            >
                <View
                    style={{
                        width: `${progress * 100}%`,
                        height: '100%',
                        backgroundColor: Colors.primary,
                        borderRadius: 3,
                    }}
                />
            </View>
        </View>
    );
}



function VideoPlayer({ uri, style }: { uri: string, style?: any }) {
    const player = useVideoPlayer({ uri }, (p) => {
        p.loop = false
    })
    return <VideoView player={player} style={style} />
}