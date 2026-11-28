import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native'
import React, { useEffect, useState, useRef } from 'react'
import { Conversation, UserStory, MessageSearchResult } from '@/types'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '@/assets/styles/MessagesScreen.styles'
import { Ionicons } from '@expo/vector-icons'
import { Colors } from '@/constants/Colors'
import { FlatList, TextInput } from 'react-native-gesture-handler'
import StoriesBar from '@/components/StoriesBar'
import StoryViewer from '@/components/StoryViewer'
import ConvoItem from '@/components/ConvoItem'
import { api, useApp } from '@/context/AppContext'
import Avatar from '@/components/Avatar';
import { formatTime } from '@/utils/formatTime';

const HighlightedText = ({
    text,
    query,
}: {
    text: string;
    query: string;
}) => {
    const index = text.toLowerCase().indexOf(query.toLowerCase());

    if (index === -1 || !query) {
        return <Text>{text}</Text>;
    }

    return (
        <Text>
            {text.slice(0, index)}
            <Text
                style={{
                    backgroundColor: 'rgba(255, 193, 7, 0.35)',
                    color: Colors.primary,
                    fontWeight: '700',
                }}
            >
                {text.slice(index, index + query.length)}
            </Text>
            {text.slice(index + query.length)}
        </Text>
    );
};



export default function MessagesScreen() {


    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(false)
    const [selectedStory, setSelectedStory] = useState<UserStory | null>(null)
    // Stores messages returned by the global conversation search.
    const [searchResults, setSearchResults] = useState<MessageSearchResult[]>([]);

    // Tracks whether a message search is running.
    const [searching, setSearching] = useState(false);

    // Prevents an older search response from replacing newer results.
    const searchRequestRef = useRef(0);

    const { setSelectedConversation, conversations, setConversations, selectedConversation, } = useApp()

    const router = useRouter()

    const fetchConversations = async () => {
        setLoading(true);

        try {
            const { data } = await api.get<{
                success: boolean;
                conversations: Conversation[];
            }>('/api/messages/conversations');

            if (data.success) {
                setConversations(data.conversations);
            }
        } catch (error) {
            console.error("FETCH CONVERSATIONS ERROR:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchConversations()
    }, [])


    const openConvo = (c: Conversation) => {
        setSelectedConversation(c)
        router.push(`/chat/${c._id}`)
    }

    // Opens a conversation and scrolls to the specific message.
    const openSearchResult = (item: MessageSearchResult) => {
        const conversation = conversations.find(
            (c) => c._id === item.conversationId
        );

        if (!conversation) {
            console.error(
                'SEARCH RESULT CONVERSATION NOT FOUND:',
                item.conversationId
            );
            return;
        }

        setSelectedConversation(conversation);

        router.push({
            pathname: '/chat/[id]',
            params: {
                id: item.conversationId,
                messageId: item._id,
            },
        });
    };


    // Automatically search messages across all conversations.

    useEffect(() => {
        const query = search.trim();

        // Invalidate previous requests when search changes.
        const requestId = ++searchRequestRef.current;

        // Restore conversations when the search is cleared.
        if (!query) {
            setSearchResults([]);
            setSearching(false);
            return;
        }

        // Don't send incomplete searches to the backend.
        if (query.length < 2) {
            setSearchResults([]);
            setSearching(false);
            return;
        }

        const timer = setTimeout(async () => {
            try {
                setSearching(true);

                const { data } = await api.get('/api/messages/search', {
                    params: { q: query },
                });

                // Ignore outdated responses.
                if (requestId !== searchRequestRef.current) return;

                if (data.success) {
                    setSearchResults(data.results || []);
                } else {
                    setSearchResults([]);
                }

            } catch (error: any) {
                if (requestId === searchRequestRef.current) {
                    console.error('SEARCH MESSAGES ERROR:', {
                        status: error.response?.status,
                        response: error.response?.data,
                        message: error.message,
                    });

                    setSearchResults([]);
                }
            } finally {
                if (requestId === searchRequestRef.current) {
                    setSearching(false);
                }
            }
        }, 350);

        return () => {
            clearTimeout(timer);
        };

    }, [search]);



    return (
        <SafeAreaView style={styles.safe} edges={['top']}>

            {/* header */}

            <View style={styles.header}>
                <Text style={styles.title}>Conversation</Text>
                <View style={styles.headerRight}>
                    <View style={styles.badge}>
                        <Text style={styles.badgeText}>{conversations.length}</Text>
                    </View>
                </View>

            </View>

            {/* search */}
            <View style={styles.searchRow}>
                <Ionicons name="search" size={16} color={Colors.outlineVariant} />
                <TextInput style={styles.searchInput}
                    placeholder='Search messages...'
                    placeholderTextColor={Colors.outlineVariant}
                    value={search}
                    onChangeText={setSearch} />
                {search.length > 0 && (
                    <TouchableOpacity onPress={() => setSearch('')}>
                        <Ionicons name="close-circle" size={16} color={Colors.outlineVariant} />
                    </TouchableOpacity>
                )}

            </View>

            {/* stories */}

            <StoriesBar onViewStory={(us) => setSelectedStory(us)} />
            {selectedStory && <StoryViewer userStory={selectedStory} onClose={() => setSelectedStory(null)} />}

            {/* divider */}
            <View style={styles.divider} />

            {/* Conversations and message search results */}

            {search.trim().length > 0 ? (
                searching ? (
                    <ActivityIndicator
                        style={{ marginTop: 40 }}
                        color={Colors.primary}
                    />
                ) : (
                    <FlatList
                        data={searchResults}
                        keyExtractor={(item) => item._id}
                        contentContainerStyle={styles.listContent}
                        keyboardShouldPersistTaps="handled"

                        renderItem={({ item }) => (
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={()=> openSearchResult(item)}
                                style={{
                                    paddingHorizontal: 16,
                                    paddingVertical: 13,
                                    borderBottomWidth: 1,
                                    borderBottomColor: Colors.outlineVariant,
                                }}
                            >
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 12,
                                    }}
                                >
                                    <Avatar
                                        name={item.participant?.name || 'User'}
                                        src={item.participant?.avatar}
                                        size={46}
                                    />

                                    <View style={{ flex: 1, gap: 5 }}>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: 15,
                                                    fontWeight: '600',
                                                    color: Colors.onSurfaceVariant,
                                                }}
                                            >
                                                {item.participant?.name || 'Unknown user'}
                                            </Text>

                                            <Text
                                                style={{
                                                    fontSize: 11,
                                                    color: Colors.onSurfaceVariant,
                                                }}
                                            >
                                                {formatTime(item.createdAt)}
                                            </Text>
                                        </View>

                                        <Text
                                            numberOfLines={2}
                                            style={{
                                                fontSize: 13,
                                                color: Colors.outlineVariant,
                                                lineHeight: 19,
                                            }}
                                        >
                                            <HighlightedText
                                                text={item.text || ''}
                                                query={search.trim()}
                                            />
                                        </Text>
                                    </View>
                                </View>
                            </TouchableOpacity>
                        )}

                    />
                )
            ) : loading ? (
                <ActivityIndicator
                    style={{ marginTop: 40 }}
                    color={Colors.primary}
                />
            ) : (
                <FlatList
                    data={conversations}
                    keyExtractor={(c) => c._id}
                    contentContainerStyle={styles.listContent}
                    renderItem={({ item }) => (
                        <ConvoItem
                            convo={item}
                            selected={false}
                            onPress={() => openConvo(item)}
                        />
                    )}
                    ListEmptyComponent={
                        <View>
                            <Ionicons
                                name="chatbubbles-outline"
                                size={44}
                                color={Colors.outlineVariant}
                            />
                            <Text style={styles.emptyTitle}>
                                No conversation
                            </Text>
                            <Text style={styles.emptySubtitle}>
                                Go to Search to start chatting
                            </Text>
                        </View>
                    }
                />
            )}

        </SafeAreaView>
    )
}