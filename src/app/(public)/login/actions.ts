"use server";

import { AuthError } from "next-auth";
import { hash } from "bcryptjs";

import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";

export type AuthActionState = {
  error: string | null;
};

const EMPTY_STATE: AuthActionState = {
  error: null,
};

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = formData.get("email");
  const password = formData.get("password");

  if (typeof email !== "string" || typeof password !== "string") {
    return { error: "Preencha email e senha." };
  }

  try {
    await signIn("credentials", {
      email: email.trim().toLowerCase(),
      password,
      redirectTo: "/dashboard",
    });

    return EMPTY_STATE;
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Email ou senha invalidos." };
    }

    throw error;
  }
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const name = formData.get("name");
  const email = formData.get("email");
  const password = formData.get("password");

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return { error: "Preencha nome, email e senha." };
  }

  const trimmedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (!trimmedName || !normalizedEmail || password.length < 6) {
    return { error: "Use nome, email valido e senha com pelo menos 6 caracteres." };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    return { error: "Ja existe uma conta com esse email." };
  }

  const passwordHash = await hash(password, 12);

  await prisma.user.create({
    data: {
      name: trimmedName,
      email: normalizedEmail,
      passwordHash,
    },
  });

  try {
    await signIn("credentials", {
      email: normalizedEmail,
      password,
      redirectTo: "/dashboard",
    });

    return EMPTY_STATE;
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Conta criada, mas o login automatico falhou." };
    }

    throw error;
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
