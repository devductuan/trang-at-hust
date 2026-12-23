import { LoginForm } from "./LoginForm";
import styles from "./admin.module.css";

/** Shown by every admin page when there is no valid session. */
export function LoginScreen() {
  return (
    <div className={`container ${styles.loginWrap}`}>
      <LoginForm />
    </div>
  );
}
