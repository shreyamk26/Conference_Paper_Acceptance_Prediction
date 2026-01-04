/**
 * Header Navigation Component
 * Sticky header with responsive mobile drawer
 */

import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { HeaderProps } from '../../types/components';
import styles from './Header.module.css';

const Header: React.FC<HeaderProps> = ({ user, onLogout }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const navItems = [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Upload Submissions', path: '/upload' },
    { label: 'Analytics', path: '/analytics' },
    { label: 'Account Settings', path: '/settings' },
  ];

  const handleLogout = async () => {
    await onLogout();
    setIsDropdownOpen(false);
    setIsDrawerOpen(false);
    navigate('/login');
  };

  const getInitials = (name: string): string => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const handleLinkClick = () => {
    setIsDrawerOpen(false);
  };

  return (
    <>
      <header className={styles.header}>
        <div className={styles.container}>
          <button className={styles.menuButton} onClick={() => setIsDrawerOpen(true)} aria-label="Open menu">
            <Menu size={24} />
          </button>

          <Link to="/dashboard" className={styles.logo}>
            <h2>Research Paper Review</h2>
          </Link>

          <nav className={styles.nav}>
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`${styles.navLink} ${
                  location.pathname === item.path ? styles.navLinkActive : ''
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className={styles.userSection}>
            {user ? (
              <div className={styles.avatar} onClick={() => setIsDropdownOpen(!isDropdownOpen)}>
                {getInitials(user.name)}
                {isDropdownOpen && (
                  <div className={styles.dropdown}>
                    <Link
                      to="/settings"
                      className={styles.dropdownItem}
                      onClick={() => setIsDropdownOpen(false)}
                    >
                      Settings
                    </Link>
                    <button className={styles.dropdownItem} onClick={handleLogout}>
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/settings" className={styles.navLink}>
                Login
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      <div
        className={`${styles.overlay} ${isDrawerOpen ? styles.overlayVisible : ''}`}
        onClick={() => setIsDrawerOpen(false)}
      />

      {/* Mobile Drawer */}
      <div className={`${styles.drawer} ${isDrawerOpen ? styles.drawerOpen : ''}`}>
        <div className={styles.drawerHeader}>
          <h3>Menu</h3>
          <button className={styles.closeButton} onClick={() => setIsDrawerOpen(false)} aria-label="Close menu">
            <X size={24} />
          </button>
        </div>

        <nav className={styles.drawerNav}>
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`${styles.drawerLink} ${
                location.pathname === item.path ? styles.drawerLinkActive : ''
              }`}
              onClick={handleLinkClick}
            >
              {item.label}
            </Link>
          ))}
          {user && (
            <button className={styles.drawerLink} onClick={handleLogout}>
              Logout
            </button>
          )}
        </nav>
      </div>
    </>
  );
};

export default Header;
