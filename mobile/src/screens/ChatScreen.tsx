import React, {useState} from 'react';
import {View, Text, ScrollView, StyleSheet, Platform, KeyboardAvoidingView} from 'react-native';
import {useAuthStore} from '../store/authStore';
import {PrimaryButton} from '../components/ui';
import {COLORS, SPACING, styles} from '../theme';
import {ChatInput, ChatBubbleLeft, ChatBubbleRight, SectionHeader} from '../components/ui';

export function ChatScreen(): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');

  const sendMessages = GiftedChat.append(messages, [
    {
      _id: Math.random().toString(36),
      text: inputText,
      createdAt: new Date().getTime(),
      sender: user?.id,
    },
  ]);

  const onSend = (messages: any[]) => {
    setMessages(sendMessages);
    setInputText('');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Team Chat</Text>
        <PrimaryButton
          title="Video"
          variant="secondary"
          size="small"
          style={{padding: 8, marginRight: 8}}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.messagesContainer}
        keyboardShouldPersistTaps="handled"
        showVerticalScrollIndicator={false}
      >
        {messages.map((message: any, index: number) => (
          <ChatBubbleLeft
            key={index}
            message={message}
            userName={message.sender?.name || 'Team'}
          />
        ))}
        {messages.length === 0 && (
          <Text style={styles.emptyState}>
            No messages yet. Start the conversation!
          </Text>
        )}
      </ScrollView>

      <ChatInput
        onSend={onSend}
        placeholder="Type a message..."
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    height: 56,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 20 : 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
    fontSize: 20,
  },
  messagesContainer: {
    padding: 24,
    gap: 16,
  },
  emptyState: {
    padding: 40,
    textAlign: 'center',
    color: COLORS.textMuted,
    fontSize: 14,
  },
});