import { View, Text, KeyboardAvoidingView, Platform, TouchableOpacity, ActivityIndicator, Alert } from 'react-native'
import React, { useState } from 'react'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { styles } from '@/assets/styles/AuthScreen.styles'
import { ScrollView, TextInput, } from 'react-native-gesture-handler'
import { LinearGradient } from 'expo-linear-gradient'
import { Colors } from '@/constants/Colors'
import { SvgXml } from 'react-native-svg'
import { Ionicons } from '@expo/vector-icons'
import { useClerk, useSignIn, useSignUp } from '@clerk/expo'

type Mode = 'login' | 'register'
export default function AuthScreen() {

    const { signIn } = useSignIn();
    const { signUp } = useSignUp();
    const { setActive } = useClerk();

    const [mode, setMode] = useState<Mode>('login')
    const [name, setName] = useState('')
    const [handle, setHandle] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false);
    const [verificationCode, setVerificationCode] = useState('')
    const [loading, setLoading] = useState(false)
    const [verifying, setVerifying] = useState(false)
    const [verifyingMode, setVerifyingMode] = useState<'login' | 'login_mfa' | 'register'>('register');

    const router = useRouter()

    const handleSubmit = async () => {
        if (!email.trim() || !password.trim()) return Alert.alert('Validation', 'Please fill in all fields')
        if (mode === 'register' && (!name.trim() || !handle.trim())) return Alert.alert('Validation', 'Please fill in all fields')

        setLoading(true)
        try {
            if (mode === 'login') {
                if (!signIn) return;
                const result = await signIn.create({
                    identifier: email,
                    password,
                });

                if (result.error) {
                    throw result.error;
                }

                if (signIn.status === 'complete') {
                    await setActive({ session: signIn.createdSessionId });
                    router.replace('/(tabs)');
                } else if (signIn.status === 'needs_first_factor' && signIn.emailCode) {
                    await signIn.emailCode.sendCode();
                    setVerifyingMode('login');
                    setVerifying(true);
                } else if (signIn.status === 'needs_second_factor' && signIn.mfa) {
                    await signIn.mfa.sendEmailCode();
                    setVerifyingMode('login_mfa');
                    setVerifying(true);
                } else if (signIn.status === 'needs_client_trust') {
                    const emailCodeFactor = signIn.supportedSecondFactors?.find(
                        (factor) => factor.strategy === 'email_code'
                    );

                    if (emailCodeFactor) {
                        await signIn.mfa.sendEmailCode();
                        setVerifyingMode('login_mfa');
                        setVerifying(true)
                    } else {
                        Alert.alert(
                            'Verification unavailable',
                            'No supported email verification method was found'
                        )
                    }
                }
            } else {
                if (!signUp) return;

                const spaceIdx = name.trim().indexOf(' ');
                const firstName = spaceIdx !== -1 ? name.trim().substring(0, spaceIdx) : name.trim();
                const lastName = spaceIdx !== -1 ? name.trim().substring(spaceIdx + 1) : '';

                const result = await signUp.create({
                    emailAddress: email,
                    password,
                    firstName,
                    lastName,
                    username: handle.toLocaleLowerCase().replace(/\s/g, ''),
                })

                if (result.error) {
                    throw result.error;
                }

                const sendResult = await signUp.verifications.sendEmailCode()
                if (sendResult.error) {
                    throw sendResult.error;
                }
                setVerifyingMode('register')
                setVerifying(true)
            }
        } catch (err: any) {
            console.log(
                'CLERK AUTH ERROR:',
                JSON.stringify(err, null, 2)
            );
            Alert.alert('Authentication Error', err?.errors?.[0]?.message || err?.message || 'Something went wrong')
        } finally {
            setLoading(false)
        }
    }

    const handleVerify = async () => {
        if (!verificationCode.trim()) return Alert.alert('Validation', 'Please enter the verification code')

        setLoading(true)
        try {
            if (verifyingMode === 'register') {
                if (!signUp) return;
                const result = await signUp.verifications.verifyEmailCode({
                    code: verificationCode
                })

                if (result.error) {
                    throw result.error;
                }

                if (signUp.status === 'complete') {
                    await setActive({ session: signUp.createdSessionId });
                    router.replace('/(tabs)');
                } else {
                    Alert.alert('Verification failed', 'Please check the code and try again.')
                }
            } else {
                if (!signIn) return;
                if (verifyingMode === 'login_mfa') {
                    await signIn.mfa.verifyEmailCode({
                        code: verificationCode
                    })
                } else {
                    await signIn.emailCode.verifyCode({
                        code: verificationCode
                    })
                }
                if (signIn.status === 'complete') {
                    await setActive({ session: signIn.createdSessionId });
                    router.replace('/(tabs)');
                } else {
                    Alert.alert('Verification failed', 'Please check the code and try again.')
                }
            }
        } catch (err: any) {
            console.log(
                'CLERK AUTH ERROR:',
                JSON.stringify(err, null, 2)
            );
            Alert.alert('Verification Error', err?.errors?.[0]?.message || err?.message || 'Something went wrong')
        } finally {
            setLoading(false)
        }
    }
    const svgMarkup = `<svg width="63" height="70" viewBox="0 0 63 70" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M33.817 52.382c0-15.988 12.96-28.948 28.948-28.948v17.585c0 15.987-12.96 28.948-28.948 28.948zm-4.869 0c0-15.988-12.96-28.948-28.948-28.948v17.585c0 15.987 12.96 28.948 28.948 28.948z" fill="#fff"/>
  <g clip-path="url(#a)">
    <path d="M31.487 0c0 8.764 7.049 15.881 15.786 15.992l.207.001-.207.001c-8.737.11-15.786 7.228-15.786 15.992 0-8.833-7.16-15.993-15.993-15.993 8.833 0 15.993-7.16 15.993-15.993" fill="#fff"/>
  </g>
  <defs>
    <clipPath id="a">
      <path fill="#fff" d="M15.494 0H47.48v31.986H15.494z"/>
    </clipPath>
  </defs>
</svg>`

    if (verifying) {
        return (
            <SafeAreaView style={styles.safe}>
                <KeyboardAvoidingView style={styles.kav} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

                        {/* logo */}
                        <View style={styles.logoRow}>
                            <LinearGradient colors={[Colors.primaryDeep, Colors.primary, Colors.primaryContainer]} style={styles.logoBox}>
                                <SvgXml xml={svgMarkup} width='50%' height='50%' />
                            </LinearGradient>
                            <Text style={styles.appName}>InstantChat</Text>
                        </View>

                        {/* hero text */}
                        <Text style={styles.heading}>Verify Email</Text>
                        <Text style={styles.subheading}>we have sent a 6-digit code to your email</Text>

                        {/* form */}

                        <View style={styles.form}>

                            <View style={styles.field}>
                                <Text style={styles.fieldLabel}>Verification Code</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="Enter 6-digit code"
                                    value={verificationCode}
                                    onChangeText={setVerificationCode}
                                    placeholderTextColor={Colors.outlineVariant}
                                    autoCapitalize='none'
                                    keyboardType='number-pad'
                                />

                            </View>

                            {/* back to sign up link */}

                            <View style={styles.toggleRow}>
                                <Text style={styles.toggleText}>
                                    Didn't receive the code?
                                </Text>
                                <TouchableOpacity onPress={() => setVerifying(false)}>
                                    <Text style={styles.toggleLink}>
                                        Go back
                                    </Text>
                                </TouchableOpacity>
                            </View>


                            {/* submit */}

                            <TouchableOpacity onPress={handleVerify} disabled={loading} activeOpacity={0.88} style={styles.btnWrapper}>
                                <LinearGradient colors={[Colors.primary, Colors.primaryContainer]}
                                    start={{ x: 0, y: 1 }}
                                    end={{ x: 1, y: 1 }}
                                    style={styles.btn}>
                                    {loading ? (
                                        <ActivityIndicator color={Colors.onPrimary}
                                            size='small' />
                                    ) : (
                                        <>
                                            <Text style={styles.btnText}>Verify Code</Text>
                                            <Ionicons name='arrow-forward' size={18} color={Colors.onPrimary} />
                                        </>

                                    )}
                                </LinearGradient>
                            </TouchableOpacity>

                        </View>

                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        )
    }

    return (
        <SafeAreaView style={styles.safe}>
            <KeyboardAvoidingView style={styles.kav} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

                    {/* logo */}
                    <View style={styles.logoRow}>
                        <LinearGradient colors={[Colors.primaryDeep, Colors.primary, Colors.primaryContainer]} style={styles.logoBox}>
                            <SvgXml xml={svgMarkup} width='50%' height='50%' />
                        </LinearGradient>
                        <Text style={styles.appName}>InstantChat</Text>
                    </View>

                    {/* hero text */}
                    <Text style={styles.heading}>{mode === 'login' ? 'Welcome back! 👋🏻' : 'Create an account'}</Text>
                    <Text style={styles.subheading}>{mode === 'login' ? 'Sign in to continue chatting' : 'Fill in your details to get started.'}</Text>

                    {/* form */}

                    <View style={styles.form}>
                        {mode === 'register' && (
                            <>
                                <View style={styles.field}>
                                    <Text style={styles.fieldLabel}>Full Name</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Enter your name"
                                        value={name}
                                        onChangeText={setName}
                                        placeholderTextColor={Colors.outlineVariant}
                                        autoCapitalize='words'
                                    />
                                </View>
                                <View style={styles.field}>
                                    <Text style={styles.fieldLabel}>Username Handle</Text>
                                    <View style={styles.handleRow}>
                                        <Text style={styles.atSign}>@</Text>
                                        <TextInput
                                            style={[styles.input, styles.handleInput]}
                                            placeholder="Enter your handle"
                                            value={handle}
                                            onChangeText={(v) => setHandle(v.toLocaleLowerCase().replace(/\s/g, ''))}
                                            placeholderTextColor={Colors.outlineVariant}
                                            autoCapitalize='none'
                                        />
                                    </View>

                                </View>

                            </>
                        )}
                        <View style={styles.field}>
                            <Text style={styles.fieldLabel}>Email</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="you@example.com"
                                value={email}
                                onChangeText={setEmail}
                                placeholderTextColor={Colors.outlineVariant}
                                autoCapitalize='none'
                                keyboardType='email-address'
                            />

                        </View>


                        <View style={styles.field}>
                            <Text style={styles.fieldLabel}>Password</Text>

                            <View style={{ position: 'relative', justifyContent: 'center' }}>
                                <TextInput
                                    style={[styles.input, { paddingRight: 45 }]}
                                    placeholder="*******"
                                    value={password}
                                    onChangeText={setPassword}
                                    placeholderTextColor={Colors.outlineVariant}
                                    secureTextEntry={!showPassword}
                                />

                                <TouchableOpacity
                                    onPress={() => setShowPassword(prev => !prev)}
                                    style={{
                                        position: 'absolute',
                                        right: 12,
                                        padding: 5,
                                    }}
                                >
                                    <Ionicons
                                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                                        size={20}
                                        color={Colors.outlineVariant}
                                    />
                                </TouchableOpacity>
                            </View>
                        </View>




                        {/* toggle mode */}
                        <View style={styles.toggleRow}>
                            <Text style={styles.toggleText}>
                                {mode === 'login' ? "Don't have an account? " : "Already have an account? "}
                            </Text>
                            <TouchableOpacity onPress={() => setMode(mode === 'login' ? 'register' : 'login')}>
                                <Text style={styles.toggleLink}>
                                    {mode === 'login' ? 'Sign up' : 'Sign in'}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* submit */}

                        <TouchableOpacity onPress={handleSubmit} disabled={loading} activeOpacity={0.88} style={styles.btnWrapper}>
                            <LinearGradient colors={[Colors.primary, Colors.primaryContainer]}
                                start={{ x: 0, y: 1 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.btn}>
                                {loading ? (
                                    <ActivityIndicator color={Colors.onPrimary}
                                        size='small' />
                                ) : (
                                    <>
                                        <Text style={styles.btnText}>{mode === 'login' ? 'Sign In' : 'Create Account'}</Text>
                                        <Ionicons name='arrow-forward' size={18} color={Colors.onPrimary} />
                                    </>

                                )}
                            </LinearGradient>
                        </TouchableOpacity>

                    </View>

                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    )
}