import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Platform } from 'react-native'
import React, { useEffect, useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '@/assets/styles/ProfileScreen.styles';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/Colors';
import Avatar from '@/components/Avatar';
import { TextInput } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { api, useApp } from '@/context/AppContext';


export default function profile() {

  const { auth, logout, updateUser } = useApp()

  const user = auth.user;

  const [editMode, setEditMode] = useState(false)
  const [profileName, setProfileName] = useState(auth.user?.name || '')
  const [profileHandle, setProfileHandle] = useState(auth.user?.handle || '')
  const [profileBio, setProfileBio] = useState(auth.user?.bio || '')
  const [avatarUri, setAvatarUri] = useState<string | null>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [savedAvatar, setSavedAvatar] = useState<string | null>(user?.avatar || null)

  const displayAvatar = avatarUri || savedAvatar || user?.avatar

  const pickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow access to your photos to change your avatar');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];

      setAvatarUri(asset.uri);

      if (Platform.OS === 'web' && asset.file) {
        setAvatarFile(asset.file);
      }
    }
  }

  const saveProfile = async () => {
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('name', profileName);
      formData.append('handle', profileHandle);
      formData.append('bio', profileBio);

      if (Platform.OS === 'web' && avatarFile) {
        formData.append('avatar', avatarFile);
      } else if (Platform.OS !== 'web' && avatarUri) {
        formData.append('avatar', {
          uri: avatarUri,
          type: 'image/jpeg',
          name: 'avatar.jpg',
        } as any);
      }

      const { data } = await api.put('/api/users/profile', formData);
      if (data.success && data.user) {
        await updateUser(data.user)
        if (data.user.avatar) setSavedAvatar(data.user.avatar)
        Alert.alert('success', 'Profile has been updated successfully');
        setEditMode(false);
        setAvatarUri(null);
      }
    } catch (err: any) {
      console.error('Profile Update Error:', err);
      Alert.alert('Error', err?.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  }

  const handleLogout = async () => {
    const performLogout = async () => {
      try {
        await logout();
      } catch (error) {
        console.error('Logout failed:', error);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to sign out?')) {
        await performLogout();
      }
      return;
    }

    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => { void performLogout(); },
      },
    ]);
  };

  const getUser = async () => {
    try {
      const { data } = await api.get('/api/users/profile');
      setProfileName(data.user.name);
      setProfileHandle(data.user.handle);
      setProfileBio(data.user.bio);
      if (data.user.avatar) {
        setSavedAvatar(data.user.avatar)
        setAvatarUri(null)
      }
    } catch (err: any) {
      console.error('Fetch User Error:', err);
      console.error('Response:', err.response?.data);
      console.error('Status:', err.response?.status);
    }
  }

  useEffect(() => {
    if (!auth.loading && auth.user) {
      getUser()
    }
  }, [auth.loading, auth.user])


  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>

        {/* header */}
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
          {!editMode && (
            <TouchableOpacity style={styles.editBtn} onPress={() => setEditMode(true)}>
              <Ionicons name='pencil' size={16} color={Colors.primary} />
              <Text style={styles.editBtnText}>Edit</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* avatar */}

        <View style={styles.avatarSection}>
          <TouchableOpacity onPress={editMode ? pickAvatar : undefined} activeOpacity={editMode ? 0.7 : 1}>
            <View style={styles.avatarWrapper}>
              <Avatar name={user?.name || '?'} src={displayAvatar} size={100} />
              {editMode && (
                <View style={styles.cameraOverlay}>
                  <Ionicons name='camera' size={22} color='#fff' />
                </View>
              )}
            </View>
          </TouchableOpacity>

          {!editMode && (
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{profileName}</Text>
              <Text style={styles.userHandle}>@{profileHandle}</Text>
              <Text style={styles.userEmail}>{user?.email}</Text>
              {user?.bio && <Text style={styles.userBio}>{profileBio}</Text>}


            </View>
          )}
        </View>

        {/* edit form */}
        {editMode && (
          <View style={styles.form}>
            {/* NAME */}
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Name</Text>
              <TextInput
                style={styles.input}
                value={profileName}
                onChangeText={setProfileName}
                placeholder='Your name'
                placeholderTextColor={Colors.outlineVariant}
                autoCapitalize='words' />
            </View>

            {/* HANDLE */}
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>HANDLE</Text>
              <View style={styles.handleRow}>
                <Text style={styles.atSign}>@</Text>
                <TextInput
                  style={[styles.input, styles.handleInput]}
                  value={profileHandle}
                  onChangeText={(v) => setProfileHandle(v.toLocaleLowerCase().
                    replace(/\s/g, ''))}
                  placeholder='username'
                  placeholderTextColor={Colors.outlineVariant}
                  autoCapitalize='none' />
              </View>

            </View>

            {/* BIO */}
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>BIO</Text>
              <TextInput
                style={[styles.input, styles.bioInput]}
                value={profileBio}
                onChangeText={setProfileBio}
                placeholder='Tell us about yourself...'
                placeholderTextColor={Colors.outlineVariant}
                multiline
                numberOfLines={3} />
            </View>

            {/* SAVE BUTTON */}
            <TouchableOpacity onPress={saveProfile} disabled={loading} style={styles.saveWrapper}
              activeOpacity={0.88} >
              <LinearGradient colors={[Colors.primary, Colors.primaryContainer]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.saveBtn} >
                {loading ? (
                  <ActivityIndicator color={Colors.onPrimary} />
                ) : (
                  <Text style={styles.saveBtnText}>Save Changes</Text>
                )}

              </LinearGradient>
            </TouchableOpacity>

            {/* cancel button */}
            <TouchableOpacity style={styles.cancelBtn} onPress={() => {
              setEditMode(false)
              setAvatarUri(null)
            }}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>

          </View>
        )}

        {/* profile options */}
        {!editMode && (
          <View style={styles.optionsSection}>
            <TouchableOpacity style={styles.optionRow}>
              <View style={styles.optionIcon}>
                <Ionicons name='settings-outline' size={20} color={Colors.onSurfaceVariant} />
              </View>
              <Text style={styles.optionText}>Settings</Text>
              <Ionicons name='chevron-forward' size={16} color={Colors.outlineVariant} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.optionRow}>
              <View style={styles.optionIcon}>
                <Ionicons name='notifications-outline' size={20} color={Colors.onSurfaceVariant} />
              </View>
              <Text style={styles.optionText}>Notifications</Text>
              <Ionicons name='chevron-forward' size={16} color={Colors.outlineVariant} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.optionRow}>
              <View style={styles.optionIcon}>
                <Ionicons name='lock-closed-outline' size={20} color={Colors.onSurfaceVariant} />
              </View>
              <Text style={styles.optionText}>Privacy & Security</Text>
              <Ionicons name='chevron-forward' size={16} color={Colors.outlineVariant} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.optionRow}>
              <View style={styles.optionIcon}>
                <Ionicons name='help-circle-outline' size={20} color={Colors.onSurfaceVariant} />
              </View>
              <Text style={styles.optionText}>Help & Support</Text>
              <Ionicons name='chevron-forward' size={16} color={Colors.outlineVariant} />
            </TouchableOpacity>

          </View>
        )}

        {/* sign out */}
        <View style={styles.signOutSection}>
          <TouchableOpacity style={styles.signOutBtn} onPress={handleLogout}>
            <Ionicons name='log-out-outline' size={18} color={Colors.error} />
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>

    </SafeAreaView>
  )
}