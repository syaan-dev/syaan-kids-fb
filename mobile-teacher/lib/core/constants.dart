class ApiConstants {
  // Android emulator: 10.0.2.2 maps to host machine's localhost
  // iOS simulator: use localhost
  // Physical device: use your machine's LAN IP e.g. http://192.168.1.10:4000
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:4000',
  );
}
