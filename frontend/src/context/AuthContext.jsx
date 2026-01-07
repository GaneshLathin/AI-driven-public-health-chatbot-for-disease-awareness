import React, { createContext, useState, useEffect, useContext } from 'react';
import { jwtDecode } from "jwt-decode";
import axios from 'axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(localStorage.getItem('token'));
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (token) {
            try {
                const decoded = jwtDecode(token);
                // Check expiry
                if (decoded.exp * 1000 < Date.now()) {
                    logout();
                } else {
                    setUser({ email: decoded.sub });
                    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
                }
            } catch (e) {
                logout();
            }
        }
        setLoading(false);
    }, [token]);

    const login = async (email, password, googleToken = null) => {
        try {
            let response;
            if (googleToken) {
                response = await axios.post('/api/auth/google', { token: googleToken });
            } else {
                const formData = new FormData();
                formData.append('username', email);
                formData.append('password', password);
                response = await axios.post('/api/token', formData);
            }

            const { access_token } = response.data;

            localStorage.setItem('token', access_token);
            setToken(access_token);
            return true;
        } catch (error) {
            console.error("Login failed", error);
            throw error;
        }
    };

    const register = async (email, password) => {
        try {
            await axios.post('/api/register', { email, password });
            // Auto login after register? Or redirect to login.
            // Let's just return true and let component handle redirect
            return true;
        } catch (error) {
            console.error("Registration failed", error);
            throw error;
        }
    };

    const googleLogin = async (token) => {
        try {
            const response = await axios.post('/api/auth/google', { token });
            const { access_token } = response.data;

            localStorage.setItem('token', access_token);
            setToken(access_token);
            return true;
        } catch (error) {
            console.error("Google login failed", error);
            throw error;
        }
    };

    const logout = () => {
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
        delete axios.defaults.headers.common['Authorization'];
    };

    return (
        <AuthContext.Provider value={{ user, token, login, logout, register, googleLogin, loading }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
