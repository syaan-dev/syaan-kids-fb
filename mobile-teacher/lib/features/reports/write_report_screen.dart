import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/api/api_client.dart';
import '../../core/models/child.dart';

class WriteReportScreen extends StatefulWidget {
  final Child child;
  const WriteReportScreen({super.key, required this.child});

  @override
  State<WriteReportScreen> createState() => _WriteReportScreenState();
}

class _WriteReportScreenState extends State<WriteReportScreen> {
  final _formKey = GlobalKey<FormState>();
  final _notesCtrl = TextEditingController();
  String _mood = 'happy';
  bool _saving = false;
  String? _error;

  static const _moods = [
    ('happy', '😊', 'Happy'),
    ('excited', '🤩', 'Excited'),
    ('tired', '😴', 'Tired'),
    ('sad', '😢', 'Sad'),
    ('sick', '🤒', 'Sick'),
  ];

  @override
  void dispose() {
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final res = await context.read<ApiClient>().post('/api/reports', data: {
        'childId': widget.child.id,
        'mood': _mood,
        'notes': _notesCtrl.text.trim(),
      });
      if (res.statusCode == 201 && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Report saved!')),
        );
        Navigator.pop(context, true);
      } else {
        setState(() {
          _error = res.data?['error'] as String? ?? 'Failed to save report';
          _saving = false;
        });
      }
    } catch (_) {
      setState(() {
        _error = 'Network error. Please try again.';
        _saving = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: Text('Report for ${widget.child.firstName}'),
        actions: [
          if (_saving)
            const Padding(
              padding: EdgeInsets.all(12),
              child: SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
            )
          else
            IconButton(
              icon: const Icon(Icons.save_outlined),
              tooltip: 'Save report',
              onPressed: _save,
            ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (_error != null) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  margin: const EdgeInsets.only(bottom: 12),
                  decoration: BoxDecoration(
                    color: Colors.red.shade50,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: Colors.red.shade200),
                  ),
                  child: Text(_error!,
                      style: TextStyle(color: Colors.red.shade700)),
                ),
              ],

              // Mood selector
              Text('How is ${widget.child.firstName} today?',
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.bold)),
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: _moods.map((m) {
                  final selected = _mood == m.$1;
                  return GestureDetector(
                    onTap: () => setState(() => _mood = m.$1),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 150),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 10),
                      decoration: BoxDecoration(
                        color:
                            selected ? cs.primaryContainer : Colors.transparent,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: selected ? cs.primary : Colors.grey.shade300,
                          width: selected ? 2 : 1,
                        ),
                      ),
                      child: Column(
                        children: [
                          Text(m.$2, style: const TextStyle(fontSize: 28)),
                          const SizedBox(height: 4),
                          Text(m.$3,
                              style: TextStyle(
                                  fontSize: 11,
                                  color: selected ? cs.primary : Colors.grey,
                                  fontWeight: selected
                                      ? FontWeight.w600
                                      : FontWeight.normal)),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 24),

              Text('Notes',
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              TextFormField(
                controller: _notesCtrl,
                minLines: 4,
                maxLines: 10,
                textInputAction: TextInputAction.newline,
                decoration: InputDecoration(
                  hintText:
                      'How was ${widget.child.firstName}\'s day? Any activities, meals, nap time…',
                  alignLabelWithHint: true,
                ),
                validator: (v) => v?.isNotEmpty == true
                    ? null
                    : 'Please add at least a short note',
              ),
              const SizedBox(height: 24),

              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: _saving ? null : _save,
                  icon: _saving
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: Colors.white))
                      : const Icon(Icons.save_outlined),
                  label: const Text('Save Report'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
