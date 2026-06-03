import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/api/api_client.dart';

class ComposeScreen extends StatefulWidget {
  final String? prefilledName;
  final String? prefilledEmail;
  final String? prefilledSubject;

  const ComposeScreen({
    super.key,
    this.prefilledName,
    this.prefilledEmail,
    this.prefilledSubject,
  });

  @override
  State<ComposeScreen> createState() => _ComposeScreenState();
}

class _ComposeScreenState extends State<ComposeScreen> {
  final _formKey = GlobalKey<FormState>();
  final _subjectCtrl = TextEditingController();
  final _bodyCtrl = TextEditingController();

  List<Map<String, String>> _guardians = [];
  String? _selectedEmail;
  bool _loadingGuardians = true;
  bool _sending = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _subjectCtrl.text = widget.prefilledSubject ?? '';
    _loadGuardians();
  }

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _bodyCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadGuardians() async {
    try {
      final res =
          await context.read<ApiClient>().get('/api/educator/guardians');
      if ((res.statusCode ?? 0) < 200 || (res.statusCode ?? 0) >= 300) {
        throw Exception('HTTP ${res.statusCode}');
      }
      final list = (res.data['guardians'] as List<dynamic>? ?? [])
          .map((j) => {
                'name': j['name'] as String? ?? '',
                'email': j['email'] as String? ?? '',
              })
          .toList();

      // Pre-select if a guardian email was passed in
      String? initial;
      if (widget.prefilledEmail != null && widget.prefilledEmail!.isNotEmpty) {
        // Prefilled recipient may not be in the list yet; add them
        final exists = list.any((g) => g['email'] == widget.prefilledEmail);
        if (!exists && widget.prefilledName != null) {
          list.insert(0, {
            'name': widget.prefilledName!,
            'email': widget.prefilledEmail!,
          });
        }
        initial = widget.prefilledEmail;
      } else if (list.isNotEmpty) {
        initial = list.first['email'];
      }

      setState(() {
        _guardians = list;
        _selectedEmail = initial;
        _loadingGuardians = false;
      });
    } catch (_) {
      setState(() {
        _loadingGuardians = false;
        _error = 'Could not load guardian list.';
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
      body: _loadingGuardians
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
                    if (_guardians.isEmpty)
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: Colors.orange.shade50,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: const Text(
                          'No guardians found. Contact the school administrator.',
                          style: TextStyle(color: Colors.orange),
                        ),
                      )
                    else ...[
                      DropdownButtonFormField<String>(
                        initialValue: _selectedEmail,
                        decoration: const InputDecoration(
                          labelText: 'To (Guardian)',
                          prefixIcon: Icon(Icons.person_outline),
                        ),
                        items: _guardians
                            .map((g) => DropdownMenuItem(
                                  value: g['email'],
                                  child: Text(g['name']!),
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
                        maxLines: 14,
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
