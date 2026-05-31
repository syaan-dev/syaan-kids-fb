import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../api/api_client.dart';
import '../models/user.dart';

enum AuthStatus { unknown, authenticated, unauthenticated }

class AuthProvider extends ChangeNotifier {
  final ApiClient _api;
  AppUser? _user;
  AuthStatus _status = AuthStatus.unknown;
  String? _error;

  AuthProvider(this._api) {
    _tryRestoreSession();
  }

  AppUser? get user => _user;
  AuthStatus get status => _status;
  String? get error => _error;
  bool get isAuthenticated => _status == AuthStatus.authenticated;

  Future<void> _tryRestoreSession() async {
    try {
      final res = await _api.get('/api/auth/me');
      if (res.statusCode == 200) {
        final u = AppUser.fromJson(res.data['user'] as Map<String, dynamic>);
        if (u.role == 'educator' || u.role == 'admin') {
          _user = u;
          _status = AuthStatus.authenticated;
        } else {
          _status = AuthStatus.unauthenticated;
          _error = 'Access restricted to educators only.';
        }
      } else {
        _status = AuthStatus.unauthenticated;
      }
    } catch (_) {
      _status = AuthStatus.unauthenticated;
    }
    notifyListeners();
  }

  Future<bool> login(String email, String password) async {
    _error = null;
    try {
      final res = await _api.post('/api/auth/login', data: {
        'email': email,
        'password': password,
      });
      if (res.statusCode == 200) {
        final u = AppUser.fromJson(res.data['user'] as Map<String, dynamic>);
        if (u.role != 'educator' && u.role != 'admin') {
          _error = 'Access restricted to educators only.';
          notifyListeners();
          return false;
        }
        _user = u;
        _status = AuthStatus.authenticated;
        notifyListeners();
        return true;
      }
      _error = res.data?['error'] as String? ?? 'Login failed';
      notifyListeners();
      return false;
    } on DioException catch (e) {
      _error = e.response?.data?['error'] as String? ?? 'Network error';
      notifyListeners();
      return false;
    }
  }

  Future<void> logout() async {
    try {
      await _api.post('/api/auth/logout');
    } catch (_) {}
    await _api.clearCookies();
    _user = null;
    _status = AuthStatus.unauthenticated;
    notifyListeners();
  }

  Future<String?> changePassword(String current, String newPass) async {
    try {
      final res = await _api.post('/api/auth/change-password', data: {
        'currentPassword': current,
        'newPassword': newPass,
      });
      if (res.statusCode == 200) return null;
      return res.data?['error'] as String? ?? 'Failed to change password';
    } on DioException catch (e) {
      return e.response?.data?['error'] as String? ?? 'Network error';
    }
  }
}
