export type Credentials = {email: string; password: string};

export type PublicUser = {
  id: string;
  email: string;
  role: 'CUSTOMER' | 'ADMIN';
};

export type AuthSession = {
  user: PublicUser;
  expiresAt: string;
};

export type IssuedSession = AuthSession & {token: string};

export class AccountExistsError extends Error {
  constructor() {
    super('Account already exists.');
    this.name = 'AccountExistsError';
  }
}

export class InvalidCredentialsError extends Error {
  constructor() {
    super('Invalid credentials.');
    this.name = 'InvalidCredentialsError';
  }
}
