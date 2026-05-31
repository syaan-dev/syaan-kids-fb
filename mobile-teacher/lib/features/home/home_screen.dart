import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../core/api/api_client.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/models/child.dart';
import '../../core/models/attendance.dart';
import '../../core/models/report.dart';
import '../../core/models/message.dart';
import '../children/child_detail_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  List<Child> _children = [];
  List<Attendance> _todayAttendance = [];
  List<DailyReport> _recentReports = [];
  List<Message> _messages = [];
  List<Announcement> _announcements = [];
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
    final api = context.read<ApiClient>();
    final today = DateFormat('yyyy-MM-dd').format(DateTime.now());
    try {
      final results = await Future.wait([
        api.get('/api/educator/children'),
        api.get('/api/attendance', query: {'date': today}),
        api.get('/api/reports'),
        api.get('/api/messages'),
        api.get('/api/announcements'),
      ]);

      for (final r in results) {
        if ((r.statusCode ?? 0) < 200 || (r.statusCode ?? 0) >= 300) {
          throw Exception('HTTP ${r.statusCode}');
        }
      }

      final childList = (results[0].data['children'] as List<dynamic>? ?? [])
          .map((j) => Child.fromJson(j as Map<String, dynamic>))
          .toList();

      final allAttendance =
          (results[1].data['attendance'] as List<dynamic>? ?? [])
              .map((j) => Attendance.fromJson(j as Map<String, dynamic>))
              .toList();

      final reports = (results[2].data['reports'] as List<dynamic>? ?? [])
          .map((j) => DailyReport.fromJson(j as Map<String, dynamic>))
          .take(5)
          .toList();

      final msgs = (results[3].data['messages'] as List<dynamic>? ?? [])
          .map((j) => Message.fromJson(j as Map<String, dynamic>))
          .toList();

      final anns = (results[4].data['announcements'] as List<dynamic>? ?? [])
          .map((j) => Announcement.fromJson(j as Map<String, dynamic>))
          .take(3)
          .toList();

      setState(() {
        _children = childList;
        _todayAttendance = allAttendance;
        _recentReports = reports;
        _messages = msgs;
        _announcements = anns;
        _loading = false;
      });
    } catch (e) {
      debugPrint('HomeScreen._load error: $e');
      setState(() {
        _error = 'Failed to load data. Please try again.';
        _loading = false;
      });
    }
  }

  int get _presentToday => _todayAttendance.where((a) => a.isPresent).length;

  int get _absentToday => _todayAttendance.where((a) => a.isAbsent).length;

  int get _unmarkedToday =>
      _children.length -
      _todayAttendance
          .where((a) => _children.any((c) => c.id == a.childId))
          .length;

  int get _unreadMessages => _messages.where((m) => !m.isRead).length;

  @override
  Widget build(BuildContext context) {
    final user = context.select<AuthProvider, String?>((a) => a.user?.name);
    final cs = Theme.of(context).colorScheme;
    final today = DateFormat('EEEE, MMMM d').format(DateTime.now());

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, size: 48, color: Colors.grey),
            const SizedBox(height: 8),
            Text(_error!, style: const TextStyle(color: Colors.grey)),
            const SizedBox(height: 16),
            FilledButton(onPressed: _load, child: const Text('Retry')),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Greeting banner
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [cs.primary, const Color(0xFF0EA5E9)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Hello, ${user?.split(' ').first ?? 'Teacher'}! 🍎',
                    style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.bold,
                        color: Colors.white),
                  ),
                  const SizedBox(height: 4),
                  Text(today,
                      style:
                          const TextStyle(color: Colors.white70, fontSize: 13)),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      _BannerChip(
                          label: '${_children.length} children',
                          icon: Icons.groups),
                      const SizedBox(width: 8),
                      _BannerChip(
                          label: '$_unmarkedToday not yet marked',
                          icon: Icons.pending_actions),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // Attendance stats
            Row(
              children: [
                _StatCard(
                  icon: Icons.check_circle_outline,
                  value: '$_presentToday',
                  label: 'Present',
                  color: Colors.green.shade50,
                  iconColor: Colors.green,
                ),
                const SizedBox(width: 12),
                _StatCard(
                  icon: Icons.cancel_outlined,
                  value: '$_absentToday',
                  label: 'Absent',
                  color: Colors.red.shade50,
                  iconColor: Colors.red,
                ),
                const SizedBox(width: 12),
                _StatCard(
                  icon: Icons.mail_outline,
                  value: '$_unreadMessages',
                  label: 'Unread',
                  color: _unreadMessages > 0
                      ? Colors.orange.shade50
                      : cs.surfaceContainerHighest,
                  iconColor: _unreadMessages > 0 ? Colors.orange : Colors.grey,
                ),
              ],
            ),
            const SizedBox(height: 20),

            // Quick attendance — show unmarked children
            if (_children.isNotEmpty) ...[
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text("Today's Attendance",
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.bold)),
                  TextButton(
                    onPressed: () {
                      // Navigate to attendance tab
                    },
                    child: const Text('View all'),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              ..._children.take(5).map((child) {
                final att = _todayAttendance
                    .where((a) => a.childId == child.id)
                    .firstOrNull;
                return _QuickAttendanceRow(
                  child: child,
                  attendance: att,
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => ChildDetailScreen(child: child),
                    ),
                  ),
                );
              }),
              if (_children.length > 5)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Center(
                    child: TextButton(
                      onPressed: () {},
                      child: Text(
                          '+${_children.length - 5} more — see Attendance tab'),
                    ),
                  ),
                ),
              const SizedBox(height: 20),
            ],

            // Announcements
            if (_announcements.isNotEmpty) ...[
              Text('Announcements',
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              ..._announcements.map((a) => Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: cs.primaryContainer,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Icon(Icons.campaign,
                                size: 18, color: cs.primary),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(a.title,
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w600)),
                                const SizedBox(height: 2),
                                Text(a.body,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                        color: Colors.grey, fontSize: 13)),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  )),
              const SizedBox(height: 20),
            ],

            // Recent reports
            if (_recentReports.isNotEmpty) ...[
              Text('Recent Reports',
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              ..._recentReports.take(3).map((r) => Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: ListTile(
                      leading: Text(r.moodEmoji,
                          style: const TextStyle(fontSize: 24)),
                      title: Text(r.childName,
                          style: const TextStyle(fontWeight: FontWeight.w600)),
                      subtitle: Text(r.notes ?? 'No notes',
                          maxLines: 1, overflow: TextOverflow.ellipsis),
                      trailing: Text(
                        r.date,
                        style:
                            const TextStyle(fontSize: 12, color: Colors.grey),
                      ),
                    ),
                  )),
            ],
          ],
        ),
      ),
    );
  }
}

class _BannerChip extends StatelessWidget {
  final String label;
  final IconData icon;
  const _BannerChip({required this.label, required this.icon});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.2),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, color: Colors.white, size: 13),
          const SizedBox(width: 5),
          Text(label,
              style: const TextStyle(color: Colors.white, fontSize: 12)),
        ],
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final IconData icon;
  final String value;
  final String label;
  final Color color;
  final Color iconColor;

  const _StatCard({
    required this.icon,
    required this.value,
    required this.label,
    required this.color,
    required this.iconColor,
  });

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: iconColor, size: 22),
            const SizedBox(height: 6),
            Text(value,
                style:
                    const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
            Text(label,
                style: const TextStyle(fontSize: 11, color: Colors.grey)),
          ],
        ),
      ),
    );
  }
}

class _QuickAttendanceRow extends StatelessWidget {
  final Child child;
  final Attendance? attendance;
  final VoidCallback onTap;

  const _QuickAttendanceRow({
    required this.child,
    this.attendance,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final Color statusColor;
    final IconData statusIcon;
    final String statusLabel;

    if (attendance == null) {
      statusColor = Colors.grey.shade400;
      statusIcon = Icons.radio_button_unchecked;
      statusLabel = 'Not marked';
    } else if (attendance!.isPresent) {
      statusColor = Colors.green;
      statusIcon = Icons.check_circle;
      statusLabel = attendance!.isCheckedOut ? 'Checked out' : 'Present';
    } else if (attendance!.isAbsent) {
      statusColor = Colors.red;
      statusIcon = Icons.cancel;
      statusLabel = 'Absent';
    } else {
      statusColor = Colors.orange;
      statusIcon = Icons.watch_later;
      statusLabel = 'Late';
    }

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        onTap: onTap,
        leading: CircleAvatar(
          backgroundColor: Theme.of(context).colorScheme.primaryContainer,
          child: Text(child.initials,
              style: TextStyle(
                  color: Theme.of(context).colorScheme.onPrimaryContainer,
                  fontWeight: FontWeight.bold)),
        ),
        title: Text(child.fullName,
            style: const TextStyle(fontWeight: FontWeight.w600)),
        subtitle: Text(child.className ?? 'No class',
            style: const TextStyle(fontSize: 12)),
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(statusIcon, color: statusColor, size: 18),
            const SizedBox(width: 4),
            Text(statusLabel,
                style: TextStyle(color: statusColor, fontSize: 12)),
          ],
        ),
      ),
    );
  }
}
