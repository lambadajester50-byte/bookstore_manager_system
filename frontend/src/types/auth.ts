export interface LoginData {
    username: string;
    password: string;
}

export interface User {
    id: number;
    username: string;
    realName: string;
    role: 'admin' | 'operator';
    isActive: boolean;
}

export interface AuthResponse {
    token: string;
    user: User;
} 