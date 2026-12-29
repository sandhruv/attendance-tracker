import React, {useState, useEffect} from 'react';
import {View, ActivityIndicator, Dimensions, Animated, useSharedValue, useAnimatedReaction, withTiming, withDelay, Easing, interpolateColor, useDerivedValue, StyleSheet} from 'react-native';
import {useFonts, Inter} from '@expo-google-fonts/inter';
import {COLORS, GRADIENTS} from '../theme';

const {width: SCREEN_WIDTH, height: SCREEN_HEIGHT} = Dimensions.get('window');

export function SplashScreen({
  onSplashComplete,
}: {
  onSplashComplete: () => void;
}): React.JSX.Element {
  const [fontsLoaded] = useFonts({
    Inter: Inter400Regular,
    InterBold: Inter700Bold,
  });

  const [showLogo, setShowLogo] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!fontsLoaded) {
      setProgress(0.33);
    }
  }, [fontsLoaded]);

  // Animate progress bar reveal
  useEffect(() => {
    if (fontsLoaded) {
      const animateProgress = () => {
        setProgress(1);
      };
      animateProgress();
    }
  }, [fontsLoaded]);

  // Logo scale animation
  const scaleAnim = useSharedValue(0);
  const opacityAnim = useSharedValue(0);

  useEffect(() => {
    scaleAnim.value = withTiming(1, {duration: 500, easing: Easing.out(Easing.cubic)}, (isFinished) => {
      if (isFinished) {
        opacityAnim.value = withTiming(1, {duration: 300});
      }
    });
  }, []);

  // Color transition animation
  const bgColor = useSharedValue(COLORS.background);

  useEffect(() => {
    bgColor.value = interpolateColor(progress, [0, 1], [COLORS.background, COLORS.background]);
  }, [progress]);

  const animateIn = () => {
    setShowLogo(true);
  };

  useEffect(() => {
    const timeout = setTimeout(animateIn, 500);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <View style={styles.container} testID="splashScreen">
      <Animated.View style={{
        ...styles.gradientBackground,
        opacity: bgColor,
      }}>
        <Animated.View style={styles.logoContainer}>
          {showLogo && (
            <Animated.View style={[
              styles.logo,
              {transform: [{scale: scaleAnim}]},
            ]}>
              <Text style={styles.logoText}>AT</Text>
            </Animated.View>
          )}
          {!showLogo && (
            <Animated.ActivityIndicator
              size="large"
              color={COLORS.electricBlue}
              style={styles.activityIndicator}
            />
          )}
        </Animated.View>
      </Animated.View>

      {/* Progress bar at bottom */}
      <Animated.View style={styles.progressBarBackground}>
        <Animated.View style={{
          ...styles.progressBar,
          width: progress * 100,
        }} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  gradientBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 0,
  },
  logoContainer: {
    position: 'relative',
    top: SCREEN_HEIGHT * 0.35,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    ...SHADOW.card,
  },
  logoText: {
    color: 'white',
    fontSize: 32,
    fontWeight: '800',
    fontFamily: 'Inter_700Bold',
  },
  activityIndicator: {
    marginTop: 16,
  },
  progressBarBackground: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: COLORS.primary,
    width: 0,
  },
});