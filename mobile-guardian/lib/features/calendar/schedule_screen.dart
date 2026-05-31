import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/api/api_client.dart';

class ScheduleScreen extends StatefulWidget {
  const ScheduleScreen({super.key});

  @override
  State<ScheduleScreen> createState() => _ScheduleScreenState();
}

class _ScheduleScreenState extends State<ScheduleScreen> {
  List<dynamic> _schedules = [];
  bool _loading = true;

  static const _dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  @override
  void initState() {
    super.initState();
    _loadSchedules();
  }

  Future<void> _loadSchedules() async {
    final api = context.read<ApiClient>();
    try {
      final res = await api.get('/schedules');
      setState(() {
        _schedules = res.data['schedules'] as List? ?? [];
        _loading = false;
      });
    } catch (_) {
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_schedules.isEmpty) {
      return const Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
        Icon(Icons.schedule, size: 48, color: Colors.grey),
        SizedBox(height: 8),
        Text('No timetable available', style: TextStyle(color: Colors.grey)),
      ]));
    }

    // Group by day
    final byDay = <int, List<dynamic>>{};
    for (final s in _schedules) {
      final day = s['dayOfWeek'] as int;
      byDay.putIfAbsent(day, () => []).add(s);
    }

    // Sort by time within each day
    byDay.forEach((_, list) => list.sort((a, b) => (a['startTime'] as String).compareTo(b['startTime'] as String)));

    // Display Mon-Fri first, then weekends
    final orderedDays = [1, 2, 3, 4, 5, 6, 0].where((d) => byDay.containsKey(d)).toList();

    return RefreshIndicator(
      onRefresh: _loadSchedules,
      child: ListView.builder(
        padding: const EdgeInsets.all(12),
        itemCount: orderedDays.length,
        itemBuilder: (context, i) {
          final day = orderedDays[i];
          final entries = byDay[day]!;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Text(_dayNames[day], style: Theme.of(context).textTheme.titleSmall?.copyWith(color: Colors.indigo)),
              ),
              ...entries.map((s) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(s['startTime'] ?? '', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                      Text(s['endTime'] ?? '', style: const TextStyle(fontSize: 11, color: Colors.grey)),
                    ],
                  ),
                  title: Text(s['activity'] ?? ''),
                  subtitle: s['location'] != null ? Text(s['location'], style: const TextStyle(fontSize: 12)) : null,
                ),
              )),
              if (i < orderedDays.length - 1) const Divider(),
            ],
          );
        },
      ),
    );
  }
}
