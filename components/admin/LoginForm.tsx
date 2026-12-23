"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/app/admin/actions";
import styles from "./admin.module.css";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <form action={formAction} className={styles.card} noValidate>
      <p className="eyebrow">Quản trị</p>
      <h1 className={styles.title}>Đăng nhập</h1>
      <span className="gold-rule" aria-hidden="true" />
      <div className="field">
        <label htmlFor="password">Mật khẩu</label>
        <input
          id="password"
          name="password"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          required
          autoFocus
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "password-error" : undefined}
        />
        {state.error && (
          <p id="password-error" className="field-error" role="alert">
            {state.error}
          </p>
        )}
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Đang kiểm tra…" : "Vào trang quản trị"}
      </button>
    </form>
  );
}
