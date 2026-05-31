import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import '../constants.dart';

class ApiClient {
  late final Dio _dio;
  final CookieJar _cookieJar = CookieJar();

  ApiClient() {
    _dio = Dio(
      BaseOptions(
        baseUrl: ApiConstants.baseUrl,
        connectTimeout: const Duration(seconds: 10),
        receiveTimeout: const Duration(seconds: 15),
        headers: {'Content-Type': 'application/json'},
        validateStatus: (status) => true,
        // On web the browser manages HttpOnly cookies automatically
        // when extra is set to {'withCredentials': true}
        extra: kIsWeb ? {'withCredentials': true} : {},
      ),
    );

    if (!kIsWeb) {
      // Native platforms: manage cookies manually via CookieJar
      _dio.interceptors.add(CookieManager(_cookieJar));
    }
  }

  Future<Response> get(String path, {Map<String, dynamic>? query}) =>
      _dio.get(path, queryParameters: query);

  Future<Response> post(String path, {dynamic data}) =>
      _dio.post(path, data: data);

  Future<Response> patch(String path, {dynamic data}) =>
      _dio.patch(path, data: data);

  Future<Response> delete(String path) => _dio.delete(path);

  Future<void> clearCookies() async {
    if (!kIsWeb) await _cookieJar.deleteAll();
    // On web, cookies are cleared by the browser on logout
    // (server sends Set-Cookie with Max-Age=0)
  }

  /// Builds a full URL for server-hosted assets (e.g. uploaded photos)
  String assetUrl(String path) => '${ApiConstants.baseUrl}$path';
}
