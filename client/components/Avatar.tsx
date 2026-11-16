import { View, Text, Image } from 'react-native'
import React from 'react'
import { styles } from '@/assets/styles/Avatar.styles'

const PALETTE = [
    '#4652b0', '#933880', '#3946a4', '#6750A4', '#7965AF',
    '#F5FF33', '#FF33A1', '#A133FF', '#33FFA1', '#FFA133',
    // Add more colors as needed
]

interface AvatarProps {
    name: string
    size?: number
    online?: boolean
    src?: string
}

export default function Avatar({ name, size = 40, online, src }: AvatarProps) {

    const color = PALETTE[name.charCodeAt(0) % PALETTE.length]

    const initials = name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()

    const indicatorSize = Math.round(size * 0.28)

    return (
        <View style={[styles.root, { width: size, height: size }]}>
            <View style={[styles.circle, { width: size, height: size }]}>
                {src ? (
                    <Image source={{ uri: src }} resizeMode='cover' style={{ width: size, height: size, borderRadius: size / 2 }} />
                ) : (
                    <Text style={[styles.initials, { fontSize: size * 0.38 }]}>
                        {initials}
                    </Text>
                )}
            </View>

            {online !== undefined && (
                <View style={[
                    styles.indicator, {
                        width: indicatorSize,
                        height: indicatorSize,
                        borderRadius: indicatorSize / 2,
                        backgroundColor: online ? '#22c55e' : '#abadae',
                        bottom: 0,
                        right: 0,
                    }]} />

            )}
        </View>
    )
}