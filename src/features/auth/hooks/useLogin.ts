import { loginSchema, type LoginInput } from "../schemas";
import { useAuthStore } from "../store/auth.store";

export function useLogin() {
  const login = useAuthStore((s) => s.login);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);
  const isLoading = useAuthStore((s) => s.isLoading);

  async function submit(values: LoginInput) {
    clearError();
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      return false;
    }
    return login(values.identifier, values.password);
  }

  return { submit, isLoading, error, clearError };
}
