import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../types';
import {useStore} from '../store/useStore';
import {describeApiError} from '../services/errors';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const {user, logout, deleteAccount, hasPendingSync} = useStore();
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = React.useState(false);
  const [password, setPassword] = React.useState('');
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const handleLogout = async () => {
    let pending = false;
    try {
      pending = await hasPendingSync();
    } catch {
      pending = false;
    }
    Alert.alert(
      'Cerrar sesión',
      pending
        ? 'Tienes cambios sin sincronizar. Si cierras sesión ahora se perderán. ¿Quieres cerrar sesión de todos modos?'
        : '¿Estás seguro de que deseas cerrar sesión?',
      [
        {text: 'Cancelar', style: 'cancel'},
        {
          text: pending ? 'Cerrar y perder cambios' : 'Cerrar sesión',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ],
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Eliminar cuenta',
      'Esta acción eliminará permanentemente tu cuenta y todos tus datos (cajas, artículos, equipos). No se puede deshacer.',
      [
        {text: 'Cancelar', style: 'cancel'},
        {
          text: 'Continuar',
          style: 'destructive',
          onPress: () => {
            setPassword('');
            setDeleteError(null);
            setDeleteModalVisible(true);
          },
        },
      ],
    );
  };

  const closeDeleteModal = () => {
    if (isDeleting) {
      return;
    }
    setDeleteModalVisible(false);
    setPassword('');
    setDeleteError(null);
  };

  const confirmDeleteAccount = async () => {
    if (!password) {
      setDeleteError('Escribe tu contraseña para confirmar.');
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount(password);
      // Al borrar la cuenta la sesión se cierra y la app vuelve a Login.
    } catch (error) {
      setDeleteError(describeApiError(error).message);
      setIsDeleting(false);
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.title}>Configuración</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Cuenta</Text>
        <View style={styles.card}>
          <View style={styles.userInfo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </Text>
            </View>
            <View style={styles.userDetails}>
              <Text style={styles.userName}>{user?.name}</Text>
              <Text style={styles.userEmail}>{user?.email}</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Funciones</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('BorrowedItems')}
            accessibilityRole="button">
            <View style={styles.menuIconContainer}>
              <Text style={styles.menuIcon}>🤝</Text>
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuTitle}>Artículos prestados</Text>
              <Text style={styles.menuSubtitle}>
                Controla lo que has prestado
              </Text>
            </View>
            <Text style={styles.menuChevron}>{'>'}</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('Teams')}
            accessibilityRole="button">
            <View style={styles.menuIconContainer}>
              <Text style={styles.menuIcon}>👥</Text>
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuTitle}>Equipos</Text>
              <Text style={styles.menuSubtitle}>
                Comparte cajas con tu familia
              </Text>
            </View>
            <Text style={styles.menuChevron}>{'>'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Aplicación</Text>
        <View style={styles.card}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Versión</Text>
            <Text style={styles.infoValue}>1.0.0</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>IA</Text>
            <Text style={styles.infoValue}>Claude Vision</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Acerca de</Text>
        <View style={styles.card}>
          <Text style={styles.aboutText}>
            BoxFinder te ayuda a organizar tu hogar usando inteligencia
            artificial. Escanea los códigos QR de tus cajas, toma fotos de
            los artículos y la IA los identificará automáticamente.
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.logoutButton}
        onPress={handleLogout}
        accessibilityRole="button">
        <Text style={styles.logoutButtonText}>Cerrar sesión</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.deleteAccountButton}
        onPress={handleDeleteAccount}
        disabled={isDeleting}
        accessibilityRole="button">
        <Text style={styles.deleteAccountButtonText}>
          {isDeleting ? 'Eliminando...' : 'Eliminar cuenta'}
        </Text>
      </TouchableOpacity>

      <Modal
        animationType="fade"
        transparent
        visible={deleteModalVisible}
        onRequestClose={closeDeleteModal}>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Confirma con tu contraseña</Text>
            <Text style={styles.modalText}>
              Para eliminar tu cuenta de forma permanente escribe tu contraseña.
            </Text>
            <TextInput
              style={styles.modalInput}
              value={password}
              onChangeText={text => {
                setPassword(text);
                setDeleteError(null);
              }}
              placeholder="Contraseña"
              placeholderTextColor="#666"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              editable={!isDeleting}
              textContentType="password"
              onSubmitEditing={confirmDeleteAccount}
              accessibilityLabel="Contraseña"
            />
            {!!deleteError && (
              <Text style={styles.modalError}>{deleteError}</Text>
            )}
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={closeDeleteModal}
                disabled={isDeleting}
                accessibilityRole="button">
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalDelete}
                onPress={confirmDeleteAccount}
                disabled={isDeleting}
                accessibilityRole="button">
                {isDeleting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalDeleteText}>Eliminar mi cuenta</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <View style={styles.bottomPadding} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#16213e',
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  modalText: {
    color: '#aaa',
    fontSize: 14,
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: '#0f3460',
    borderRadius: 10,
    padding: 14,
    color: '#fff',
    fontSize: 16,
  },
  modalError: {
    color: '#e94560',
    fontSize: 14,
    marginTop: 10,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 20,
    gap: 12,
  },
  modalCancel: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  modalCancelText: {
    color: '#888',
    fontSize: 16,
  },
  modalDelete: {
    minHeight: 44,
    minWidth: 150,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#e94560',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalDeleteText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  header: {
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#888',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#e94560',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  userDetails: {
    marginLeft: 16,
  },
  userName: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  userEmail: {
    color: '#888',
    fontSize: 14,
    marginTop: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  menuIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0f3460',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuIcon: {
    fontSize: 20,
  },
  menuContent: {
    flex: 1,
  },
  menuTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  menuSubtitle: {
    color: '#888',
    fontSize: 12,
    marginTop: 2,
  },
  menuChevron: {
    color: '#666',
    fontSize: 18,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  infoLabel: {
    color: '#888',
    fontSize: 14,
  },
  infoValue: {
    color: '#fff',
    fontSize: 14,
  },
  divider: {
    height: 1,
    backgroundColor: '#0f3460',
    marginVertical: 8,
  },
  aboutText: {
    color: '#888',
    fontSize: 14,
    lineHeight: 20,
  },
  logoutButton: {
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e94560',
  },
  logoutButtonText: {
    color: '#e94560',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteAccountButton: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: 'transparent',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  deleteAccountButtonText: {
    color: '#888',
    fontSize: 14,
    fontWeight: '500',
  },
  bottomPadding: {
    height: 40,
  },
});
