import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/api/api_client.dart';

class HolidaysScreen extends StatefulWidget {
  const HolidaysScreen({super.key});

  @override
  State<HolidaysScreen> createState() => _HolidaysScreenState();
}

class _HolidaysScreenState extends State<HolidaysScreen> {
  List<dynamic> _holidays = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadHolidays();
  }

  Future<void> _loadHolidays() async {
    final api = context.read<ApiClient>();
    try {
      final res = await api.get('/holidays', query: {
        'year': DateTime.now().year.toString(),
      });
      setState(() {
        _holidays = res.data['holidays'] as List? ?? [];
        _loading = false;
      });
    } catch (_) {
      setState(() => _loading = false);
    }
  }

  IconData _typeIcon(String type) {
    switch (type) {
      case 'holiday': return Icons.celebration;
      case 'closure': return Icons.block;
      case 'inset_day': return Icons.school;
      default: return Icons.beach_access;
    }
  }

  Color _typeColor(String type) {
    switch (type) {
      case 'holiday': return Colors.green;
      case 'closure': return Colors.red;
      case 'inset_day': return Colors.orange;
      default: return Colors.grey;
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_holidays.isEmpty) {
      return const Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
        Icon(Icons.beach_access, size: 48, color: Colors.grey),
        SizedBox(height: 8),
        Text('No holidays listed', style: TextStyle(color: Colors.grey)),
      ]));
    }

    return RefreshIndicator(
      onRefresh: _loadHolidays,
      child: ListView.builder(
        padding: const EdgeInsets.all(12),
        itemCount: _holidays.length,
        itemBuilder: (context, i) {
          final h = _holidays[i];
          final type = h['type'] ?? 'holiday';
          final start = (h['startDate'] ?? '').toString().substring(0, 10);
          final end = (h['endDate'] ?? '').toString().substring(0, 10);

          return Card(
            margin: const EdgeInsets.only(bottom: 8),
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: _typeColor(type).withOpacity(0.1),
                child: Icon(_typeIcon(type), color: _typeColor(type), size: 20),
              ),
              title: Text(h['title'] ?? ''),
              subtitle: Text(
                start == end ? start : '$start → $end',
                style: const TextStyle(fontSize: 12),
              ),
              trailing: Chip(
                label: Text(type.replaceAll('_', ' '), style: const TextStyle(fontSize: 10)),
                backgroundColor: _typeColor(type).withOpacity(0.1),
                padding: EdgeInsets.zero,
                materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
            ),
          );
        },
      ),
    );
  }
}
