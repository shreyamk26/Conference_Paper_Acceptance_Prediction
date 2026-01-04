/**
 * Settings Page Component
 * Authentication and profile management
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import AuthForm from '../../components/AuthForm/AuthForm';
import { validateName, validateEmail, validatePassword } from '../../utils/validation';
import styles from './Settings.module.css';

const Settings: React.FC = () => {
  const navigate = useNavigate();
  const { user, login, register, logout, updateUser } = useAuth();
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const API_BASE_URL = 'http://localhost:5000/api';

  const handleAuth = async (email: string, password: string, name?: string) => {
    try {
      if (authMode === 'login') {
        await login({ email, password });
      } else {
        await register({ email, password, name: name! });
      }
      navigate('/dashboard');
    } catch (error) {
      console.error('Authentication failed:', error);
      setErrors({ submit: error.message });
    }
  };

  const validateProfile = (): boolean => {
    const newErrors: Record<string, string> = {};

    const nameValidation = validateName(name);
    if (!nameValidation.isValid) {
      newErrors.name = nameValidation.error!;
    }

    const emailValidation = validateEmail(email);
    if (!emailValidation.isValid) {
      newErrors.email = emailValidation.error!;
    }

    if (currentPassword || newPassword) {
      if (!currentPassword) {
        newErrors.currentPassword = 'Current password is required to change password';
      }
      if (!newPassword) {
        newErrors.newPassword = 'New password is required to change password';
      } else {
        const passwordValidation = validatePassword(newPassword);
        if (!passwordValidation.isValid) {
          newErrors.newPassword = passwordValidation.error!;
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage('');
    setErrors({});

    if (!validateProfile()) return;

    setSaving(true);
    try {
      const updateData: any = { name, email };
      
      if (currentPassword && newPassword) {
        updateData.currentPassword = currentPassword;
        updateData.newPassword = newPassword;
      }

      const token = localStorage.getItem('token');
      
      const response = await fetch(`${API_BASE_URL}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        
        if (errorData.error === 'Email already taken') {
          throw new Error('This email is already registered with another account');
        } else if (errorData.error === 'Invalid current password') {
          throw new Error('The current password you entered is incorrect');
        } else if (errorData.error === 'Incomplete password change') {
          throw new Error('Both current and new password are required to change password');
        } else {
          throw new Error(errorData.details || 'Profile update failed');
        }
      }

      const data = await response.json();
      
      const transformedUser = {
        id: data.user.id.toString(),
        email: data.user.email,
        name: data.user.name,
        createdAt: data.user.created_at
      };
      
      updateUser(transformedUser);
      
      if (data.token) {
        localStorage.setItem('token', data.token);
      }
      
      setSuccessMessage(data.message);
      setCurrentPassword('');
      setNewPassword('');

    } catch (error) {
      console.error('Profile update failed:', error);
      setErrors({ submit: error.message });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleReset = () => {
    setName(user?.name || '');
    setEmail(user?.email || '');
    setCurrentPassword('');
    setNewPassword('');
    setErrors({});
    setSuccessMessage('');
  };

  if (!user) {
    return (
      <AuthForm 
        mode={authMode} 
        onSubmit={handleAuth} 
        onToggleMode={() => setAuthMode(authMode === 'login' ? 'register' : 'login')} 
      />
    );
  }

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Account Settings</h1>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Profile Information</h3>
        
        {successMessage && (
          <div className={styles.success}>{successMessage}</div>
        )}
        
        {errors.submit && (
          <div className={styles.error}>{errors.submit}</div>
        )}

        <form onSubmit={handleProfileUpdate}>
          <div className={styles.formGroup}>
            <label htmlFor="name" className={styles.label}>
              Full Name
            </label>
            <input
              id="name"
              type="text"
              className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
            />
            {errors.name && <span className={styles.error}>{errors.name}</span>}
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="email" className={styles.label}>
              Email
            </label>
            <input
              id="email"
              type="email"
              className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
            />
            {errors.email && <span className={styles.error}>{errors.email}</span>}
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>User ID</label>
            <input 
              type="text" 
              className={styles.input} 
              value={user.id}
              disabled 
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="currentPassword" className={styles.label}>
              Current Password
            </label>
            <input
              id="currentPassword"
              type="password"
              className={`${styles.input} ${errors.currentPassword ? styles.inputError : ''}`}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password to change it"
            />
            {errors.currentPassword && (
              <span className={styles.error}>{errors.currentPassword}</span>
            )}
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="newPassword" className={styles.label}>
              New Password
            </label>
            <input
              id="newPassword"
              type="password"
              className={`${styles.input} ${errors.newPassword ? styles.inputError : ''}`}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password (min 6 characters)"
            />
            {errors.newPassword && <span className={styles.error}>{errors.newPassword}</span>}
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.button} ${styles.cancelButton}`}
              onClick={handleReset}
            >
              Reset
            </button>
            <button
              type="submit"
              className={`${styles.button} ${styles.saveButton}`}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Session</h3>
        <button
          className={`${styles.button} ${styles.logoutButton}`}
          onClick={handleLogout}
        >
          Logout
        </button>
      </div>
    </div>
  );
};

export default Settings;