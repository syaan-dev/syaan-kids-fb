import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/api/api_client.dart';
import 'core/providers/auth_provider.dart';
import 'app.dart';

void main() {
  runApp(
    MultiProvider(
      providers: [
        Provider<ApiClient>(create: (_) => ApiClient()),
        ChangeNotifierProxyProvider<ApiClient, AuthProvider>(
          create: (ctx) => AuthProvider(ctx.read<ApiClient>()),
          update: (ctx, api, prev) => prev ?? AuthProvider(api),
        ),
      ],
      child: const SyaanTeacherApp(),
    ),
  );
}
