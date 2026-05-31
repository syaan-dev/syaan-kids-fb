import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/api/api_client.dart';

class EventsScreen extends StatefulWidget {
  const EventsScreen({super.key});

  @override
  State<EventsScreen> createState() => _EventsScreenState();
}

class _EventsScreenState extends State<EventsScreen> {
  List<dynamic> _events = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadEvents();
  }

  Future<void> _loadEvents() async {
    final api = context.read<ApiClient>();
    try {
      final now = DateTime.now();
      final res = await api.get('/events', query: {
        'year': now.year.toString(),
        'month': now.month.toString(),
      });
      setState(() {
        _events = res.data['events'] as List? ?? [];
        _loading = false;
      });
    } catch (_) {
      setState(() => _loading = false);
    }
  }

  Future<void> _rsvp(String eventId, String status) async {
    final api = context.read<ApiClient>();
    try {
      await api.post('/events/$eventId/rsvp', data: {'status': status});
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('RSVP: $status')));
      _loadEvents();
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Failed to RSVP')));
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_events.isEmpty) {
      return const Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
        Icon(Icons.event, size: 48, color: Colors.grey),
        SizedBox(height: 8),
        Text('No upcoming events', style: TextStyle(color: Colors.grey)),
      ]));
    }

    return RefreshIndicator(
      onRefresh: _loadEvents,
      child: ListView.builder(
        padding: const EdgeInsets.all(12),
        itemCount: _events.length,
        itemBuilder: (context, i) {
          final ev = _events[i];
          return Card(
            margin: const EdgeInsets.only(bottom: 12),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(ev['title'] ?? '', style: Theme.of(context).textTheme.titleSmall),
                  const SizedBox(height: 4),
                  Text(
                    '${(ev['startDate'] ?? '').toString().substring(0, 10)}'
                    '${ev['endDate'] != null && ev['endDate'] != ev['startDate'] ? ' → ${ev['endDate'].toString().substring(0, 10)}' : ''}',
                    style: const TextStyle(color: Colors.grey, fontSize: 13),
                  ),
                  if (ev['description'] != null && ev['description'].toString().isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(ev['description'], style: const TextStyle(fontSize: 13)),
                  ],
                  if (ev['className'] != null) ...[
                    const SizedBox(height: 4),
                    Chip(label: Text(ev['className'], style: const TextStyle(fontSize: 11)), padding: EdgeInsets.zero, materialTapTargetSize: MaterialTapTargetSize.shrinkWrap),
                  ],
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      ElevatedButton.icon(
                        onPressed: () => _rsvp(ev['id'], 'attending'),
                        icon: const Icon(Icons.check, size: 16),
                        label: const Text('Attending', style: TextStyle(fontSize: 12)),
                        style: ElevatedButton.styleFrom(backgroundColor: Colors.green.shade50, foregroundColor: Colors.green.shade700),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton.icon(
                        onPressed: () => _rsvp(ev['id'], 'maybe'),
                        icon: const Icon(Icons.help_outline, size: 16),
                        label: const Text('Maybe', style: TextStyle(fontSize: 12)),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton.icon(
                        onPressed: () => _rsvp(ev['id'], 'declined'),
                        icon: const Icon(Icons.close, size: 16),
                        label: const Text('Decline', style: TextStyle(fontSize: 12)),
                        style: OutlinedButton.styleFrom(foregroundColor: Colors.red),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
