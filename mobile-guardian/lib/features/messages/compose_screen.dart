import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/api/api_client.dart';

class ComposeScreen extends StatefulWidget {
  const ComposeScreen({super.key});

  @override
  State<ComposeScreen> createState() => _ComposeScreenState();
}

class _ComposeScreenState extends State<ComposeScreen> {
  final _formKey = GlobalKey<FormState>();
  final _subjectCtrl = TextEditingController();
  final _bodyCtrl = TextEditingController();

  List<Map<String, String>> _educators = [];
  String? _selectedEmail;
  bool _loadingEducators = true;
  bool _sending = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadEducators();
  }

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _bodyCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadEducators() async {
    try {
      final res =
          await context.read<ApiClient>().get('/api/guardian/educators');
      setState(() {
        _educators = (res.data['educators'] as List<dynamic>? ?? [])
            .map((j) => {
                  'name': j['name'] as String? ?? '',
                  'email': j['email'] as String? ?? '',
                })
            .toList();
        if (_educators.isNotEmpty) _selectedEmail = _educators.first['email'];
        _loadingEducators = false;
      });
    } catch (_) {
      setState(() {
        _loadingEducators = false;
        _error = 'Could not load educators list.';
      });
    }
  }

  Future<void> _send() async {
    if (!_formKey.currentState!.validate() || _selectedEmail == null) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    final res = await context.read<ApiClient>().post('/api/messages', data: {
      'toEmail': _selectedEmail,
      'subject': _subjectCtrl.text.trim(),
      'body': _bodyCtrl.text.trim(),
    });
    setState(() => _sending = false);
    if (res.statusCode == 201 && mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Message sent!')));
      Navigator.pop(context, true);
    } else {
      setState(
          () => _error = res.data?['error'] as String? ?? 'Failed to send');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('New Message'),
        actions: [
          if (_sending)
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
              icon: const Icon(Icons.send),
              tooltip: 'Send',
              onPressed: _send,
            ),
        ],
      ),
      body: _loadingEducators
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_error != null)
                      Container(
                        margin: const EdgeInsets.only(bottom: 12),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: Colors.red.shade50,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: Colors.red.shade200),
                        ),
                        child: Text(_error!,
                            style: TextStyle(color: Colors.red.shade700)),
                      ),
                    if (_educators.isEmpty)
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: Colors.orange.shade50,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: const Text(
                          'No educators found. Contact the school administrator.',
                          style: TextStyle(color: Colors.orange),
                        ),
                      )
                    else ...[
                      DropdownButtonFormField<String>(
                        initialValue: _selectedEmail,
                        decoration: const InputDecoration(
                          labelText: 'To',
                          prefixIcon: Icon(Icons.person_outline),
                        ),
                        items: _educators
                            .map((e) => DropdownMenuItem(
                                  value: e['email'],
                                  child: Text(e['name']!),
                                ))
                            .toList(),
                        onChanged: (v) => setState(() => _selectedEmail = v),
                        validator: (v) =>
                            v == null ? 'Please select a recipient' : null,
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _subjectCtrl,
                        textInputAction: TextInputAction.next,
                        decoration: const InputDecoration(
                          labelText: 'Subject',
                          prefixIcon: Icon(Icons.subject),
                        ),
                        validator: (v) =>
                            v?.isNotEmpty == true ? null : 'Subject required',
                      ),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _bodyCtrl,
                        minLines: 5,
                        maxLines: 12,
                        textInputAction: TextInputAction.newline,
                        decoration: const InputDecoration(
                          labelText: 'Message',
                          alignLabelWithHint: true,
                          prefixIcon: Padding(
                            padding: EdgeInsets.only(bottom: 80),
                            child: Icon(Icons.message_outlined),
                          ),
                        ),
                        validator: (v) => v?.isNotEmpty == true
                            ? null
                            : 'Message body required',
                      ),
                    ],
                  ],
                ),
              ),
            ),
    );
  }
}
