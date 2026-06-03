import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../../core/api/api_client.dart';
import '../../core/models/child.dart';
import '../../core/models/attendance.dart';
import '../../core/models/report.dart';
import '../messages/compose_screen.dart';
import '../reports/write_report_screen.dart';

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
    _tabs = TabController(length: 3, vsync: this);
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
    final results = <Attendance>[];
    await Future.wait(List.generate(14, (i) {
      final date = now.subtract(Duration(days: i));
      final dateStr = DateFormat('yyyy-MM-dd').format(date);
      return api.get('/api/attendance', query: {'date': dateStr}).then((res) {
        final all = (res.data['attendance'] as List<dynamic>? ?? []);
        for (final j in all) {
          final att = Attendance.fromJson(j as Map<String, dynamic>);
          if (att.childId == widget.child.id) results.add(att);
        }
      }).catchError((_) {});
    }));
    results.sort((a, b) => b.date.compareTo(a.date));
    if (mounted) {
      setState(() {
        _weekAttendance = results;
        _loadingAtt = false;
      });
    }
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
        actions: [
          // Quick message to guardian
          if (child.guardians.isNotEmpty)
            IconButton(
              icon: const Icon(Icons.chat_bubble_outline),
              tooltip: 'Message guardian',
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => ComposeScreen(
                    prefilledName: child.guardians.first.name,
                    prefilledEmail: child.guardians.first.email,
                    prefilledSubject: 'Re: ${child.firstName}',
                  ),
                ),
              ),
            ),
          // Write daily report
          IconButton(
            icon: const Icon(Icons.edit_note),
            tooltip: 'Write report',
            onPressed: () async {
              final saved = await Navigator.push<bool>(
                context,
                MaterialPageRoute(
                  builder: (_) => WriteReportScreen(child: child),
                ),
              );
              if (saved == true) _loadReports();
            },
          ),
        ],
        bottom: TabBar(
          controller: _tabs,
          tabs: const [
            Tab(icon: Icon(Icons.info_outline), text: 'Info'),
            Tab(icon: Icon(Icons.calendar_today), text: 'Attendance'),
            Tab(icon: Icon(Icons.book_outlined), text: 'Reports'),
          ],
        ),
      ),
      body: Column(
        children: [
          // Child summary strip
          Container(
            width: double.infinity,
            color: cs.primaryContainer.withOpacity(0.3),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: cs.primaryContainer,
                  child: Text(child.initials,
                      style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.bold,
                          color: cs.onPrimaryContainer)),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(child.fullName,
                          style: const TextStyle(
                              fontSize: 16, fontWeight: FontWeight.bold)),
                      if (child.ageInYears != null)
                        Text('${child.ageInYears} years old',
                            style: const TextStyle(
                                color: Colors.grey, fontSize: 12)),
                      if (child.className != null)
                        Text('Class: ${child.className}',
                            style: const TextStyle(
                                color: Colors.grey, fontSize: 12)),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              controller: _tabs,
              children: [
                _InfoTab(child: child),
                _AttendanceTab(
                    attendance: _weekAttendance, loading: _loadingAtt),
                _ReportsTab(
                  reports: _reports,
                  loading: _loadingRep,
                  child: child,
                  onReportAdded: _loadReports,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────── Info Tab ───────────────────────────────────

class _InfoTab extends StatelessWidget {
  final Child child;
  const _InfoTab({required this.child});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const _SectionHeader('Personal Details'),
        const SizedBox(height: 8),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                _InfoRow(
                  icon: Icons.cake_outlined,
                  label: 'Date of Birth',
                  value: child.dob != null
                      ? _formatDate(child.dob!)
                      : 'Not recorded',
                ),
                const Divider(height: 20),
                _InfoRow(
                  icon: Icons.school_outlined,
                  label: 'Class',
                  value: child.className ?? 'Not assigned',
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        if (child.allergies?.isNotEmpty == true ||
            child.medicalNotes?.isNotEmpty == true) ...[
          const _SectionHeader('Medical Information'),
          const SizedBox(height: 8),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  if (child.allergies?.isNotEmpty == true) ...[
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(Icons.warning_amber,
                            color: Colors.orange, size: 18),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('Allergies',
                                  style: TextStyle(
                                      fontWeight: FontWeight.w600,
                                      fontSize: 13,
                                      color: Colors.grey)),
                              const SizedBox(height: 2),
                              Text(child.allergies!,
                                  style: const TextStyle(
                                      color: Colors.orange,
                                      fontWeight: FontWeight.w500)),
                            ],
                          ),
                        ),
                      ],
                    ),
                    if (child.medicalNotes?.isNotEmpty == true)
                      const Divider(height: 20),
                  ],
                  if (child.medicalNotes?.isNotEmpty == true)
                    _InfoRow(
                      icon: Icons.medical_information_outlined,
                      label: 'Medical Notes',
                      value: child.medicalNotes!,
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
        ],
        if (child.guardians.isNotEmpty) ...[
          const _SectionHeader('Guardians & Emergency Contacts'),
          const SizedBox(height: 8),
          ...child.guardians.map((g) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 22,
                        backgroundColor: cs.primaryContainer,
                        child: Text(
                          g.name.isNotEmpty ? g.name[0].toUpperCase() : '?',
                          style: TextStyle(
                              fontWeight: FontWeight.bold,
                              color: cs.onPrimaryContainer),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(g.name,
                                style: const TextStyle(
                                    fontWeight: FontWeight.w600)),
                            Text(
                              g.relationship.toUpperCase(),
                              style: const TextStyle(
                                  fontSize: 11, color: Colors.grey),
                            ),
                            if (g.email.isNotEmpty)
                              Text(g.email,
                                  style: const TextStyle(
                                      fontSize: 12, color: Colors.grey)),
                            if (g.phone?.isNotEmpty == true)
                              Text(g.phone!,
                                  style: const TextStyle(
                                      fontSize: 12, color: Colors.grey)),
                          ],
                        ),
                      ),
                      Builder(
                        builder: (ctx) => IconButton(
                          icon: Icon(Icons.chat_bubble_outline,
                              color: cs.primary, size: 20),
                          tooltip: 'Message ${g.name}',
                          onPressed: () => Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) => ComposeScreen(
                                prefilledName: g.name,
                                prefilledEmail: g.email,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              )),
        ],
      ],
    );
  }

  String _formatDate(String iso) {
    final dt = DateTime.tryParse(iso);
    if (dt == null) return iso;
    return DateFormat('MMMM d, yyyy').format(dt);
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;
  const _SectionHeader(this.title);

  @override
  Widget build(BuildContext context) => Text(
        title,
        style: Theme.of(context)
            .textTheme
            .titleSmall
            ?.copyWith(fontWeight: FontWeight.bold, color: Colors.grey),
      );
}

class _InfoRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;

  const _InfoRow(
      {required this.icon, required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 18, color: Colors.grey),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label,
                  style: const TextStyle(
                      fontSize: 12,
                      color: Colors.grey,
                      fontWeight: FontWeight.w500)),
              const SizedBox(height: 2),
              Text(value, style: const TextStyle(fontWeight: FontWeight.w500)),
            ],
          ),
        ),
      ],
    );
  }
}

// ─────────────────────────────── Attendance Tab ─────────────────────────────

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
          subtitle: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (att.checkInTime != null)
                Text('In: ${att.checkInTime}',
                    style: const TextStyle(fontSize: 11)),
              if (att.checkOutTime != null)
                Text('Out: ${att.checkOutTime}',
                    style: const TextStyle(fontSize: 11)),
              if (att.absenceReason?.isNotEmpty == true)
                Text('Reason: ${att.absenceReason}',
                    style: const TextStyle(fontSize: 11, color: Colors.red)),
            ],
          ),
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

// ─────────────────────────────── Reports Tab ─────────────────────────────────

class _ReportsTab extends StatelessWidget {
  final List<DailyReport> reports;
  final bool loading;
  final Child child;
  final VoidCallback onReportAdded;

  const _ReportsTab({
    required this.reports,
    required this.loading,
    required this.child,
    required this.onReportAdded,
  });

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());

    return Scaffold(
      body: reports.isEmpty
          ? const Center(
              child:
                  Text('No reports yet.', style: TextStyle(color: Colors.grey)),
            )
          : ListView.builder(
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
                            Text(r.moodEmoji,
                                style: const TextStyle(fontSize: 24)),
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
            ),
      floatingActionButton: FloatingActionButton.small(
        onPressed: () async {
          final saved = await Navigator.push<bool>(
            context,
            MaterialPageRoute(
              builder: (_) => WriteReportScreen(child: child),
            ),
          );
          if (saved == true) onReportAdded();
        },
        tooltip: 'Add report',
        child: const Icon(Icons.add),
      ),
    );
  }
}
