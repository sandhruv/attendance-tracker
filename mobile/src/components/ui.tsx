import React from 'react';
import {
  View,
  Text,
  Pressable,
  TextInput,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import GiftedChat from 'react-native-gifted-chat';
import RTCView from 'react-native-rtc-view';

import {COLORS, SPACING, radiuses, SHADOW} from '../theme';

const baseStyles = StyleSheet.create({
  // Base styles from original theme
  flex: {flex: 1},
  screen: {flex: 1, backgroundColor: COLORS.background},
  centered: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24},
  loginContent: {flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: 48, paddingBottom: 36},
  pageContent: {padding: 20, gap: 16},
  brandMark: {width: 56, height: 56, borderRadius: 18, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 24},
  brandMarkText: {color: 'white', fontSize: 20, fontWeight: '800'},
  eyebrow: {color: COLORS.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginBottom: 6},
  title: {fontSize: 30, lineHeight: 36, color: COLORS.text, fontWeight: '800'},
  titleSmall: {fontSize: 24, lineHeight: 30, color: COLORS.text, fontWeight: '800'},
  subtitle: {fontSize: 15, color: COLORS.secondary, marginTop: 8, marginBottom: 24},
  card: {backgroundColor: COLORS.card, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, padding: 20, marginBottom: 16},
  cardTitle: {fontSize: 17, fontWeight: '700', color: COLORS.text, marginBottom: 10},
  label: {fontSize: 13, fontWeight: '700', color: COLORS.text, marginBottom: 8},
  spacedLabel: {marginTop: 16},
  input: {backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, color: COLORS.text, fontSize: 15},
  linkText: {color: COLORS.primary, fontWeight: '700', fontSize: 14, marginTop: 8},
  primaryButton: {backgroundColor: COLORS.primary, borderRadius: 12, minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 18},
  primaryButtonPressed: {opacity: 0.9, transform: [{scale: 0.98}]},
  dangerButton: {backgroundColor: COLORS.danger},
  secondaryButton: {backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primaryBorder},
  disabledButton: {opacity: 0.55},
  primaryButtonText: {color: '#FFFFFF', fontWeight: '800', fontSize: 15},
  secondaryButtonText: {color: COLORS.primaryDark},
  notice: {backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder, borderWidth: 1, borderRadius: 14, padding: 15, marginTop: 4},
  noticeTitle: {color: COLORS.text, fontWeight: '800', marginBottom: 6},
  noticeText: {color: COLORS.secondary, fontSize: 13, lineHeight: 19},
  footer: {textAlign: 'center', color: COLORS.secondary, fontSize: 12, marginTop: 22},
  errorText: {color: COLORS.danger, fontSize: 13, marginTop: 6},
  inlineLoader: {marginTop: 12},
  cardLoader: {margin: 20},
  rowBetween: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  rowCenter: {flexDirection: 'row', alignItems: 'center', gap: 8},
  textButton: {padding: 8},
  statusRow: {flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 12, marginBottom: 8},
  statusDot: {width: 10, height: 10, borderRadius: 5},
  statusText: {fontSize: 20, fontWeight: '800', color: COLORS.text},
  bodyText: {color: COLORS.secondary, fontSize: 14, lineHeight: 20},
  helperText: {color: COLORS.secondary, fontSize: 12, lineHeight: 17, marginTop: 6},
  infoRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border},
  infoValue: {color: COLORS.text, fontWeight: '700', fontSize: 13},
  goodText: {color: COLORS.success},
  statsRow: {flexDirection: 'row', gap: 8},
  statCard: {flex: 1, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, padding: 13, borderRadius: 14},
  statNumber: {fontSize: 22, fontWeight: '800', color: COLORS.text, fontVariant: ['tabular-nums']},
  statLabel: {fontSize: 11, color: COLORS.secondary, marginTop: 3},
  filterRow: {flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap'},
  filterChip: {borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, paddingHorizontal: 10, paddingVertical: 7},
  filterChipSelected: {backgroundColor: COLORS.primary, borderColor: COLORS.primary},
  filterText: {fontSize: 11, color: COLORS.secondary, fontWeight: '700'},
  filterTextSelected: {color: '#FFFFFF'},
  refreshButton: {marginLeft: 'auto', padding: 4},
  pageButton: {paddingHorizontal: 7},
  listContent: {paddingHorizontal: 20, paddingBottom: 28, gap: 10},
  employeeCard: {backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, padding: 16, marginBottom: 10},
  statusPill: {overflow: 'hidden', borderRadius: 16, paddingHorizontal: 9, paddingVertical: 5, fontSize: 11, fontWeight: '800'},
  statusPillGood: {color: COLORS.success, backgroundColor: '#D1FAE5'},
  statusPillStale: {color: COLORS.secondary, backgroundColor: '#F1F5F9'},
  statusPillDanger: {color: COLORS.danger, backgroundColor: '#FFE4E6'},
  emptyState: {textAlign: 'center', color: COLORS.secondary, marginTop: 32, padding: 24},
  errorBox: {margin: 20, padding: 16, borderRadius: 14, backgroundColor: '#FFF1F2'},
  routeHeader: {padding: 16, paddingBottom: 10},
  dateInput: {marginTop: 4},
  map: {flex: 1},
  mapFooter: {padding: 12, textAlign: 'center', color: COLORS.secondary, backgroundColor: COLORS.card},
  offlineBanner: {backgroundColor: '#FEF3C7', borderBottomWidth: 1, borderColor: '#FDE68A', paddingVertical: 6, paddingHorizontal: 16},
  offlineBannerText: {color: '#92400E', fontSize: 12, fontWeight: '700', textAlign: 'center'},
  skeleton: {backgroundColor: '#E9EDF5', borderRadius: 10},
  stickyBar: {padding: 16, paddingBottom: 20, backgroundColor: COLORS.card, borderTopWidth: 1, borderTopColor: COLORS.border},
  sectionTitle: {fontSize: 13, fontWeight: '800', color: COLORS.secondary, letterSpacing: 0.6, marginTop: 8, marginBottom: 4},
  destructive: {color: COLORS.danger, fontWeight: '700', fontSize: 14, marginTop: 16, textAlign: 'center'},
  chartTitle: {fontSize: 15, fontWeight: '800', color: COLORS.text, marginBottom: 2},
  chartSubtitle: {fontSize: 12, color: COLORS.secondary, marginBottom: 12},
  chartLegend: {flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10},
  chartLegendItem: {flexDirection: 'row', alignItems: 'center', gap: 6},
  chartLegendDot: {width: 9, height: 9, borderRadius: 5},
  chartLegendText: {fontSize: 12, color: COLORS.secondary, fontWeight: '600'},
  chartValue: {fontSize: 10, fontWeight: '700', color: COLORS.text},
});

// ===== AUTH & CORE COMPONENTS =====

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => [
        baseStyles.primaryButton,
        variant === 'secondary' && baseStyles.secondaryButton,
        variant === 'danger' && baseStyles.dangerButton,
        disabled && baseStyles.disabledButton,
        pressed && !disabled && baseStyles.primaryButtonPressed,
      ]}>
      <Text style={[baseStyles.primaryButtonText, variant === 'secondary' && baseStyles.secondaryButtonText]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[baseStyles.filterChip, selected && baseStyles.filterChipSelected]}>
      <Text style={[baseStyles.filterText, selected && baseStyles.filterTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function InfoRow({label, value, good}: {label: string; value: string; good?: boolean}): React.JSX.Element {
  return (
    <View style={baseStyles.infoRow}>
      <Text style={baseStyles.bodyText}>{label}</Text>
      <Text style={[baseStyles.infoValue, good && baseStyles.goodText]}>{value}</Text>
    </View>
  );
}

export function StatCard({label, value}: {label: string; value: number | string}): React.JSX.Element {
  return (
    <View style={baseStyles.statCard}>
      <Text style={baseStyles.statNumber}>{value}</Text>
      <Text style={baseStyles.statLabel}>{label}</Text>
    </View>
  );
}

export function StatusPill({value, tone = 'stale'}: {value: string; tone?: 'good' | 'stale' | 'danger'}): React.JSX.Element {
  return (
    <Text
      style={[
        baseStyles.statusPill,
        tone === 'good' ? baseStyles.statusPillGood : tone === 'danger' ? baseStyles.statusPillDanger : baseStyles.statusPillStale,
      ]}>
      {value}
    </Text>
  );
}

export function EmptyState({text}: {text: string}): React.JSX.Element {
  return <Text style={baseStyles.emptyState}>{text}</Text>;
}

export function ErrorState({message, onRetry}: {message: string; onRetry: () => void}): React.JSX.Element {
  return (
    <View style={baseStyles.errorBox}>
      <Text style={baseStyles.errorText}>{message}</Text>
      <Pressable onPress={onRetry} accessibilityRole="button">
        <Text style={baseStyles.linkText}>Try again</Text>
      </Pressable>
    </View>
  );
}

export function Skeleton({height = 16, width = '100%' as number | `${number}%`}: {height?: number; width?: number | `${number}%`}): React.JSX.Element {
  return <View style={[baseStyles.skeleton, {height, width}]} />;
}

export function ListSkeleton({rows = 4}: {rows?: number}): React.JSX.Element {
  return (
    <View style={{gap: 10, paddingHorizontal: 20}}>
      {Array.from({length: rows}).map((_, index) => (
        <View key={index} style={baseStyles.employeeCard}>
          <Skeleton height={18} width="55%" />
          <View style={{height: 8}} />
          <Skeleton height={12} width="80%" />
          <View style={{height: 8}} />
          <Skeleton height={12} width="40%" />
        </View>
      ))}
    </View>
  );
}

export function OfflineBanner({offline}: {offline: boolean}): React.JSX.Element | null {
  if (!offline) {
    return null;
  }
  return (
    <View style={baseStyles.offlineBanner}>
      <Text style={baseStyles.offlineBannerText}>You are offline · changes will sync when connected</Text>
    </View>
  );
}

export function Loader(): React.JSX.Element {
  return (
    <View style={baseStyles.centered}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );
}

// ===== NEW PREMIUM COMPONENTS =====

export function GradientBackground({colors, style}: {colors: string[]; style?: any}): React.JSX.Element {
  return (
    <View style={[styles.gradientContainer, styles.backgroundGradient, style]}>
      {colors.map((color, index) => (
        <View
          key={index}
          style={[
            styles.gradientBox,
            {backgroundColor: color},
          ]}
        />
      ))}
    </View>
  );
}

export function PremiumCard({
  children,
  elevation = 'medium',
  border = true,
  style,
}: {
  children: React.JSX.Element;
  elevation?: 'none' | 'low' | 'medium' | 'high';
  border?: boolean;
  style?: any;
}): React.JSX.Element {
  const shadow = SHADOW[elevation] || SHADOW.medium;

  return (
    <View style={[baseStyles.card, shadow, border && baseStyles.card, style]}>
      {children}
    </View>
  );
}

export function PremiumInput({
  label,
  placeholder,
  value,
  onChangeText,
  secureTextEntry = false,
  rightIcon,
  leftIcon,
  error,
  onFocus,
  onBlur,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  secureTextEntry?: boolean;
  rightIcon?: React.JSX.Element;
  leftIcon?: React.JSX.Element;
  error?: string;
  onFocus?: () => void;
  onBlur?: () => void;
}): React.JSX.Element {
  return (
    <View style={baseStyles.inputRow}>
      <Text style={baseStyles.label}>{label}</Text>
      <View style={baseStyles.inputContainer}>
        <TextInput
          style={[
            baseStyles.input,
            baseStyles.inputPassword,
            {secureTextEntry},
          ]}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textMuted}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry}
          onFocus={onFocus}
          onBlur={onBlur}
        />
        {rightIcon || (leftIcon && <View style={baseStyles.inputIconContainer}>
          {leftIcon}
        </View>)}
      </View>
      {error && <Text style={baseStyles.errorText}>{error}</Text>}
    </View>
  );
}

export function PremiumButton({
  title,
  onPress,
  disabled = false,
  variant = 'primary',
  size = 'medium',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'small' | 'medium' | 'large';
}): React.JSX.Element {
  let buttonStyle;
  let textStyle;

  switch (variant) {
    case 'primary':
      buttonStyle = [baseStyles.primaryButton, baseStyles.primaryButtonGradient];
      textStyle = baseStyles.primaryButtonText;
      break;
    case 'secondary':
      buttonStyle = [baseStyles.secondaryButton];
      textStyle = baseStyles.secondaryButtonText;
      break;
    case 'danger':
      buttonStyle = [baseStyles.dangerButton];
      textStyle = baseStyles.primaryButtonText;
      break;
  }

  if (disabled) {
    buttonStyle.push(baseStyles.disabledButton);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => [
        buttonStyle,
        pressed && !disabled && baseStyles.primaryButtonPressed,
      ]}>
      <Text style={[textStyle, {fontFamily: 'Inter_700Bold'}]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function AnimatedFAB({
  onPress,
  color = COLORS.primary,
  size = 'large',
}: {
  onPress: () => void;
  color?: string;
  size?: 'small' | 'medium' | 'large';
}): React.JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.fab,
        {backgroundColor: color},
      ]}>
      <Text style={styles.fabText}>+</Text>
    </Pressable>
  );
}

// Chat components using GiftedChat proper syntax (= for props)
export function ChatBubbleLeft({message, userName}: {
  message: any;
  userName: string;
}): React.JSX.Element {
  return (
    <GiftedChat.Bubble
      message={message}
      user={userName}
      backgroundColor={COLORS.electricBlue}
      textColor="#FFFFFF"
      image={message.images?.[0]}
      sentAt={new Date(message.created_at).getTime()}
      onLongPress={() => {}}
    />
  );
}

export function ChatBubbleRight({message, userName}: {
  message: any;
  userName: string;
}): React.JSX.Element {
  return (
    <GiftedChat.Bubble
      message={message}
      user={userName}
      backgroundColor={COLORS.primary}
      textColor="#FFFFFF"
      image={message.images?.[0]}
      sentAt={new Date(message.created_at).getTime()}
      onLongPress={() => {}}
    />
  );
}

export function ChatInput({
  onSend,
  placeholder = 'Type a message...',
}: {
  onSend: (messages: any[]) => void;
  placeholder?: string;
}): React.JSX.Element {
  return (
    <GiftedChat.Input
      placeholder={placeholder}
      sendButtonTitle="Send"
      onSend={onSend}
      inputStyle={[
        styles.chatInput,
        {backgroundColor: COLORS.card, borderColor: COLORS.border},
      ]}
      sendButtonStyle={[
        styles.chatSendButton,
        {backgroundColor: COLORS.primary, borderColor: COLORS.primary},
      ]}
      sendButtonTextStyle={[
        styles.chatSendButtonText,
        {color: '#FFFFFF', fontWeight: '800'},
      ]}
    />
  );
}

export function VideoCallButton({
  onPress,
  disabled = false,
  title = 'Start Video Call',
}: {
  onPress: () => void;
  disabled?: boolean;
  title?: string;
}): React.JSX.Element {
  return (
    <PrimaryButton
      title={title}
      onPress={onPress}
      disabled={disabled}
      variant="primary"
    />
  );
}

export function NavButton({
  icon,
  label,
  onPress,
  active = false,
}: {
  icon: React.JSX.Element;
  label: string;
  onPress: () => void;
  active?: boolean;
}): React.JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      style={[
        baseStyles.filterChip,
        active && baseStyles.filterChipSelected,
      ]}>
      <View style={styles.navIconContainer}>
        {icon}
      </View>
      <Text style={[
        baseStyles.filterText,
        active && baseStyles.filterTextSelected,
      ]}>{label}</Text>
    </Pressable>
  );
}

export function BottomNavIcon({
  icon,
  active = false,
  onPress,
}: {
  icon: React.JSX.Element;
  active?: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.bottomNavIcon,
        active && styles.bottomNavIconActive,
      ]}>
      {icon}
    </Pressable>
  );
}

// Premium app bar
export function PremiumAppBar({
  title,
  leftAction,
  rightAction,
  showBack = false,
}: {
  title: string;
  leftAction?: {
    label: string;
    onPress: () => void;
  };
  rightAction?: {
    label: string;
    onPress: () => void;
  };
  showBack?: boolean;
}): React.JSX.Element {
  return (
    <View style={baseStyles.appBar}>
      <View style={baseStyles.appBarLeft}>
        {showBack && (
          <Pressable onPress={() => {}} style={baseStyles.appBackButton}>
            <Text style={baseStyles.appBackIcon}>arrow_back</Text>
          </Pressable>
        )}
        {leftAction && (
          <Pressable onPress={leftAction.onPress} style={baseStyles.appButton}>
            <Text style={baseStyles.appButtonText}>{leftAction.label}</Text>
          </Pressable>
        )}
      </View>
      <Text style={baseStyles.appBarTitle}>{title}</Text>
      <View style={baseStyles.appBarRight}>
        {rightAction && (
          <Pressable onPress={rightAction.onPress} style={baseStyles.appButton}>
            <Text style={baseStyles.appButtonText}>{rightAction.label}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

// Premium divider
export function PremiumDivider(): React.JSX.Element {
  return <View style={baseStyles.divider} />;
}

// Section header
export function SectionHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}): React.JSX.Element {
  return (
    <View style={baseStyles.sectionHeader}>
      <Text style={baseStyles.sectionHeaderTitle}>{title}</Text>
      {subtitle && (
        <Text style={baseStyles.sectionHeaderSubtitle}>{subtitle}</Text>
      )}
    </View>
  );
}

// Separator
export function Separator(): React.JSX.Element {
  return <View style={baseStyles.separator} />;
}

// Video component for WebRTC
export function VideoComponent({stream}: {stream: any}): React.JSX.Element {
  return (
    <RTCView
      objectFit="cover"
      style={styles.video}
      mirror={true}
    />
  );
}

const styles = StyleSheet.create({
  gradientContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  backgroundGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gradientBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  separator: {
    height: 24,
  },
  appBar: {
    height: 56,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 20 : 0,
  },
  appBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  appBackButton: {
    padding: 8,
  },
  appBackIcon: {
    color: '#FFFFFF',
    fontSize: 20,
  },
  appBarTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
    fontSize: 20,
    textAlign: 'center',
  },
  appButton: {
    padding: 8,
  },
  appButtonText: {
    color: '#FFFFFF',
    fontFamily: 'Inter_600Medium',
    fontSize: 14,
  },
  appBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fab: {
    position: 'absolute',
    right: 24,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 9999,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
  },
  chatInput: {
    height: 50,
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 16,
  },
  chatSendButton: {
    width: 56,
    height: 50,
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatSendButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },
  navIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    backgroundColor: COLORS.card,
  },
  bottomNavIcon: {
    padding: 12,
  },
  bottomNavIconActive: {
    padding: 12,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radiuses.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    paddingHorizontal: 14,
    height: 56,
  },
  inputIconContainer: {
    paddingHorizontal: 12,
  },
  video: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});