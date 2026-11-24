import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native'
import React, { useEffect, useState } from 'react'
import { Conversation, UserStory } from '@/types'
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

export default function MessagesScreen() {


    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(false)
    const [selectedStory, setSelectedStory] = useState<UserStory | null>(null)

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

    const lowerSearch = search.toLocaleLowerCase()
    const filtered = search ? conversations.filter(
        (c) => c.participant?.name.toLocaleLowerCase().includes(lowerSearch) || c.
            participant?.handle.toLocaleLowerCase().includes(lowerSearch)
    ) : conversations;

    const openConvo = (c: Conversation) => {
        setSelectedConversation(c)
        router.push(`/chat/${c._id}`)
    }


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
                    placeholder='Search conversation...'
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

            {/* conversations */}
            {loading ? (
                <ActivityIndicator style={{ marginTop: 40 }} color={Colors.primary} />
            ) : (
                <FlatList
                    data={filtered}
                    keyExtractor={(c) => c._id}
                    contentContainerStyle={styles.listContent}
                    renderItem={({ item }) => <ConvoItem convo={item} selected={false}
                        onPress={() => openConvo(item)} />}
                    ListEmptyComponent={
                        <View>
                            <Ionicons name='chatbubbles-outline' size={44} color={Colors.outlineVariant} />
                            <Text style={styles.emptyTitle}>No conversation</Text>
                            <Text style={styles.emptySubtitle}>Go to Search to start chatting</Text>
                        </View>
                    } />
            )}

        </SafeAreaView>
    )
}