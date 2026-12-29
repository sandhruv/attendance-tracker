import React, {useState, useEffect} from 'react';
import {View, Text, ScrollView, StyleSheet, Platform, Alert, ActivityIndicator} from 'react-native';
import {useAuthStore} from '../store/authStore';
import {PrimaryButton} from '../components/ui';
import {COLORS, SPACING, styles} from '../theme';

// WebRTC import - will be available after native module setup
import RTCPeerConnection, {
  RTCIceCandidate,
  RTCSessionDescription,
} from 'react-native-webrtc';

export function VideoCallScreen({route}: {route: any}): React.JSX.Element {
  const user = useAuthStore(state => state.user);
  const [localStream, setLocalStream] = useState<any>(null);
  const [remoteStream, setRemoteStream] = useState<any>(null);
  const [callStatus, setCallStatus] = useState<'idle' | 'calling' | 'active'>('idle');
  const [peerConnection, setPeerConnection] = useState<RTCPeerConnection | null>(null);

  useEffect(() => {
    // Initialize WebRTC peer connection
    const pc = new RTCPeerConnection();
    setPeerConnection(pc);

    // Handle local stream addition
    if (localStream) {
      localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
    }

    // Handle remote stream
    pc.ontrack = (event: any) => {
      setRemoteStream(event.streams[0]);
    };

    // Handle ICE candidates
    pc.onicecandidate = (event: any) => {
      if (event.candidate) {
        // Send candidate to signaling server
      }
    };

    return () => {
      pc.close();
    };
  }, []);

  const startCall = async () => {
    try {
      setCallStatus('calling');
      
      // Get local media
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      setLocalStream(stream);

      if (peerConnection) {
        localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));
      }

      // Create offer
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      
      setCallStatus('active');
    } catch (error) {
      Alert.alert('Error', 'Failed to start video call: ' + error.message);
      setCallStatus('idle');
    }
  };

  const endCall = () => {
    setCallStatus('idle');
    if (peerConnection) {
      peerConnection.close();
    }
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
    }
  };

  if (!user) {
    return null;
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Video Call</Text>
        <PrimaryButton title="End Call" variant="danger" onPress={endCall} style={{marginRight: 16}} />
      </View>

      {callStatus === 'idle' && (
        <View style={styles.idleState}>
          <PrimaryButton title="Start Video Call" onPress={startCall} variant="primary" style={{width: '100%', marginBottom: 16}} />
          <Text style={styles.idleDescription}>Connect with your team via video call</Text>
        </View>
      )}

      {callStatus === 'calling' && (
        <View style={styles.callingState}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.callingText}>Establishing video connection...</Text>
        </View>
      )}

      {callStatus === 'active' && remoteStream && (
        <View style={styles.remoteVideo}>
          <Text style={styles.remoteVideoTitle}>Remote Participant</Text>
          <VideoComponent stream={remoteStream} />
        </View>
      )}

      {localStream && (
        <View style={styles.localVideo}>
          <Text style={styles.localVideoTitle}>Your Video</Text>
          <VideoComponent stream={localStream} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  idleState: {},
  idleDescription: {
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  callingState: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callingText: {
    color: COLORS.primary,
    fontSize: 16,
    marginTop: 12,
  },
  activeState: {},
  remoteVideo: {
    borderRadius: radiuses.lg,
    overflow: 'hidden',
    marginBottom: 16,
  },
  remoteVideoTitle: {
    color: COLORS.secondary,
    fontSize: 12,
    marginBottom: 8,
    textAlign: 'center',
  },
  localVideo: {
    borderRadius: radiuses.lg,
    overflow: 'hidden',
    marginTop: 16,
    backgroundColor: COLORS.card,
  },
  localVideoTitle: {
    color: COLORS.secondary,
    fontSize: 12,
    marginBottom: 8,
    textAlign: 'center',
    padding: 8,
  },
});