/**
 * Authentication Form Component
 * Handles login and registration with validation
 */

import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { AuthFormProps } from "../../types/components";
import {
  validateEmail,
  validatePassword,
  validateName,
} from "../../utils/validation";
import styles from "./AuthForm.module.css";

const AuthForm: React.FC<Partial<AuthFormProps>> = ({
  mode: initialMode,
  onSubmit: customOnSubmit,
  onToggleMode: customOnToggleMode,
}) => {
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">(
    initialMode || "login"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState("");
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    const emailValidation = validateEmail(email);
    if (!emailValidation.isValid) {
      newErrors.email = emailValidation.error!;
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      newErrors.password = passwordValidation.error!;
    }

    if (mode === "register") {
      const nameValidation = validateName(name);
      if (!nameValidation.isValid) {
        newErrors.name = nameValidation.error!;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError("");

    if (!validate()) return;

    setLoading(true);
    try {
      if (customOnSubmit) {
        await customOnSubmit(email, password, name);
      } else {
        if (mode === "login") {
          await login({ email, password });
        } else {
          await register({ email, password, name });
        }
        navigate("/dashboard");
      }
    } catch (error: any) {
      setGeneralError(error.message || "An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleMode = () => {
    if (customOnToggleMode) {
      customOnToggleMode();
    } else {
      setMode(mode === "login" ? "register" : "login");
      setErrors({});
      setGeneralError("");
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.formWrapper}>
        <div className={styles.appTitle}>
          <h1>Research Paper Review</h1>
          <p>Professional paper review and analytics platform</p>
        </div>
        <form
          className={styles.form}
          onSubmit={handleSubmit}
          noValidate
          aria-labelledby="form-title"
          aria-describedby={generalError ? "form-error" : undefined}
        >
          <h2 id="form-title" className={styles.title}>
            {mode === "login" ? "Login" : "Create Account"}
          </h2>

          {generalError && (
            <div
              id="form-error"
              className={styles.generalError}
              role="alert"
              aria-live="polite"
            >
              {generalError}
            </div>
          )}

          {mode === "register" && (
            <div className={styles.formGroup}>
              <label htmlFor="name" className={styles.label}>
                Full Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                className={`${styles.input} ${
                  errors.name ? styles.inputError : ""
                }`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dr. Jane Smith"
                autoComplete="name"
                required
                aria-required="true"
                aria-invalid={errors.name ? "true" : "false"}
                aria-describedby={errors.name ? "name-error" : undefined}
              />
              {errors.name && (
                <span id="name-error" className={styles.error} role="alert">
                  {errors.name}
                </span>
              )}
            </div>
          )}

          <div className={styles.formGroup}>
            <label htmlFor="email" className={styles.label}>
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              className={`${styles.input} ${
                errors.email ? styles.inputError : ""
              }`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
              aria-required="true"
              aria-invalid={errors.email ? "true" : "false"}
              aria-describedby={errors.email ? "email-error" : undefined}
            />
            {errors.email && (
              <span id="email-error" className={styles.error} role="alert">
                {errors.email}
              </span>
            )}
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="password" className={styles.label}>
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              className={`${styles.input} ${
                errors.password ? styles.inputError : ""
              }`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              aria-required="true"
              aria-invalid={errors.password ? "true" : "false"}
              aria-describedby={errors.password ? "password-error" : undefined}
            />
            {errors.password && (
              <span id="password-error" className={styles.error} role="alert">
                {errors.password}
              </span>
            )}
          </div>

          <button
            type="submit"
            className={styles.submitButton}
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Login"
              : "Create Account"}
          </button>

          <div className={styles.toggle}>
            {mode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}
            <button
              type="button"
              className={styles.toggleButton}
              onClick={handleToggleMode}
            >
              {mode === "login" ? "Sign up" : "Login"}
            </button>
          </div>
        </form>

        {mode === "login" && (
          <div
            style={{
              marginTop: "16px",
              textAlign: "center",
              color: "#9E9E9E",
              fontSize: "14px",
            }}
          >
            <p>Demo credentials:</p>
            <p>Email: demo@example.com</p>
            <p>Password: password123</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuthForm;
