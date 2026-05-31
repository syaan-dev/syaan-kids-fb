import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../core/api/api_client.dart';
import '../../core/models/child.dart';
import '../../core/models/attendance.dart';
import '../../core/models/report.dart';

class ChildDetailScreen extends StatefulWidget {
  final Child child;
  const ChildDetailScreen({super.key, required this.child});

  @override
  State<ChildDetailScreen> createState() => _ChildDetailScreenState();
}

class _ChildDetailScreenState extends State<ChildDetailScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabs;
  List<Attendance> _weekAttendance = [];
  List<DailyReport> _reports = [];
  bool _loadingAtt = true;
  bool _loadingRep = true;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 2, vsync: this);
    _loadAttendance();
    _loadReports();
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _loadAttendance() async {
    final api = context.read<ApiClient>();
    final now = DateTime.now();
    // fetch last 7 days
    final results = <Attendance>[];
    await Future.wait(List.generate(7, (i) {
      final date = now.subtract(Duration(days: i));
      final dateStr = DateFormat('yyyy-MM-dd').format(date);
      return api
          .get('/api/attendance', query: {'date': dateStr})
          .then((res) {
        final all = (res.data['attendance'] as List<dynamic>? ?? []);
        for (final j in all) {
          final att = Attendance.fromJson(j as Map<String, dynamic>);
          if (att.childId == widget.child.id) results.add(att);
        }
      }).catchError((_) {});
    }));
    results.sort((a, b) => b.date.compareTo(a.date));
    if (mounted) setState(() {
      _weekAttendance = results;
      _loadingAtt = false;
    });
  }

  Future<void> _loadReports() async {
    try {
      final res = await context.read<ApiClient>().get(
            '/api/reports',
            query: {'childId': widget.child.id},
          );
      if (mounted) {
        setState(() {
          _reports = (res.data['reports'] as List<dynamic>? ?? [])
              .map((j) => DailyReport.fromJson(j as Map<String, dynamic>))
              .toList();
          _loadingRep = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loadingRep = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final child = widget.child;
    final cs = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: Text(child.fullName),
        bottom: TabBar(
          controller: _tabs,
          tabs: const [
            Tab(icon: Icon(Icons.calendar_today), text: 'Attendance'),
            Tab(icon: Icon(Icons.book), text: 'Reports'),
          ],
        ),
      ),
      body: Column(
        children: [
          // Child info card at top
          Container(
            width: double.infinity,
            color: cs.primaryContainer.withOpacity(0.3),
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 32,
                  backgroundColor: cs.primaryContainer,
                  child: Text(child.initials,
                      style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.bold,
                          color: cs.onPrimaryContainer)),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(child.fullName,
                          style: const TextStyle(
                              fontSize: 18, fontWeight: FontWeight.bold)),
                      if (child.ageInYears != null)
                        Text('${child.ageInYears} years old',
                            style: const TextStyle(color: Colors.grey)),
                      if (child.className != null)
                        Text('Class: ${child.className}',
                            style: const TextStyle(color: Colors.grey)),
                      if (child.allergies?.isNotEmpty == true)
                        Row(children: [
                          const Icon(Icons.warning_amber,
                              size: 14, color: Colors.orange),
                          const SizedBox(width: 4),
                          Expanded(
                            child: Text('Allergies: ${child.allergies}',
                                style: const TextStyle(
                                    color: Colors.orange, fontSize: 12)),
                          ),
                        ]),
                    ],
                  ),
                ),
              ],
            ),
          ),
          // Tabs
          Expanded(
            child: TabBarView(
              controller: _tabs,
              children: [
                _AttendanceTab(
                    attendance: _weekAttendance, loading: _loadingAtt),
                _ReportsTab(reports: _reports, loading: _loadingRep),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _AttendanceTab extends StatelessWidget {
  final List<Attendance> attendance;
  final bool loading;

  const _AttendanceTab({required this.attendance, required this.loading});

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());
    if (attendance.isEmpty) {
      return const Center(
        child: Text('No attendance records found.',
            style: TextStyle(color: Colors.grey)),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: attendance.length,
      itemBuilder: (ctx, i) {
        final att = attendance[i];
        final Color color;
        final IconData icon;
        if (att.isPresent) {
          color = Colors.green;
          icon = Icons.check_circle;
        } else if (att.isAbsent) {
          color = Colors.red;
          icon = Icons.cancel;
        } else {
          color = Colors.orange;
          icon = Icons.watch_later;
        }
        return ListTile(
          leading: Icon(icon, color: color),
          title: Text(att.date),
          subtitle: att.markedBy != null
              ? Text('Marked by ${att.markedBy}')
              : null,
          trailing: Chip(
            label: Text(att.status.toUpperCase(),
                style: TextStyle(color: color, fontSize: 11)),
            backgroundColor: color.withOpacity(0.1),
            side: BorderSide.none,
            padding: EdgeInsets.zero,
          ),
        );
      },
    );
  }
}

class _ReportsTab extends StatelessWidget {
  final List<DailyReport> reports;
  final bool loading;

  const _ReportsTab({required this.reports, required this.loading});

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());
    if (reports.isEmpty) {
      return const Center(
        child: Text('No reports yet.', style: TextStyle(color: Colors.grey)),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: reports.length,
      itemBuilder: (ctx, i) {
        final r = reports[i];
        return Card(
          margin: const EdgeInsets.only(bottom: 12),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(r.moodEmoji, style: const TextStyle(fontSize: 24)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(r.date,
                              style: const TextStyle(
                                  fontWeight: FontWeight.bold)),
                          if (r.authorName != null)
                            Text('by ${r.authorName}',
                                style: const TextStyle(
                                    color: Colors.grey, fontSize: 12)),
                        ],
                      ),
                    ),
                  ],
                ),
                if (r.notes?.isNotEmpty == true) ...[
                  const SizedBox(height: 8),
                  Text(r.notes!),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}
