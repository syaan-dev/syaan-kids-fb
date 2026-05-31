import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/api/api_client.dart';
import '../../core/models/child.dart';
import 'child_detail_screen.dart';

class ChildrenScreen extends StatefulWidget {
  const ChildrenScreen({super.key});

  @override
  State<ChildrenScreen> createState() => _ChildrenScreenState();
}

class _ChildrenScreenState extends State<ChildrenScreen> {
  List<Child> _children = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context.read<ApiClient>().get('/api/guardian/children');
      setState(() {
        _children = (res.data['children'] as List<dynamic>? ?? [])
            .map((j) => Child.fromJson(j as Map<String, dynamic>))
            .toList();
        _loading = false;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to load children.';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());

    if (_error != null) {
      return Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Icon(Icons.error_outline, size: 48, color: Colors.grey),
          const SizedBox(height: 8),
          Text(_error!, style: const TextStyle(color: Colors.grey)),
          const SizedBox(height: 16),
          FilledButton(onPressed: _load, child: const Text('Retry')),
        ]),
      );
    }

    if (_children.isEmpty) {
      return const Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Icon(Icons.child_care, size: 64, color: Colors.grey),
          SizedBox(height: 12),
          Text('No children linked to your account.',
              style: TextStyle(color: Colors.grey)),
          SizedBox(height: 4),
          Text('Contact the school administrator.',
              style: TextStyle(color: Colors.grey, fontSize: 12)),
        ]),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _children.length,
        itemBuilder: (ctx, i) {
          final child = _children[i];
          return Card(
            margin: const EdgeInsets.only(bottom: 12),
            child: InkWell(
              borderRadius: BorderRadius.circular(12),
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(
                    builder: (_) => ChildDetailScreen(child: child)),
              ),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 28,
                      backgroundColor:
                          Theme.of(context).colorScheme.primaryContainer,
                      child: Text(
                        child.initials,
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.bold,
                          color: Theme.of(context)
                              .colorScheme
                              .onPrimaryContainer,
                        ),
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(child.fullName,
                              style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.bold)),
                          const SizedBox(height: 4),
                          if (child.ageInYears != null)
                            Text('${child.ageInYears} years old',
                                style: const TextStyle(
                                    color: Colors.grey, fontSize: 13)),
                          if (child.className != null)
                            Row(children: [
                              const Icon(Icons.school,
                                  size: 13, color: Colors.grey),
                              const SizedBox(width: 4),
                              Text(child.className!,
                                  style: const TextStyle(
                                      color: Colors.grey, fontSize: 13)),
                            ]),
                          if (child.allergies?.isNotEmpty == true) ...[
                            const SizedBox(height: 4),
                            Row(children: [
                              const Icon(Icons.warning_amber,
                                  size: 13, color: Colors.orange),
                              const SizedBox(width: 4),
                              Expanded(
                                child: Text(child.allergies!,
                                    style: const TextStyle(
                                        color: Colors.orange,
                                        fontSize: 12),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis),
                              ),
                            ]),
                          ],
                        ],
                      ),
                    ),
                    const Icon(Icons.chevron_right, color: Colors.grey),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
