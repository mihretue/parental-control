import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../api/api_error.dart';
import '../../l10n/l10n.dart';
import '../../services/push_setup.dart';
import '../../services/session.dart';

/// Step 2 of sign-in: the 6-digit code. New parents also give their name.
class OtpScreen extends StatefulWidget {
  const OtpScreen({super.key, required this.contact, this.devCode});

  final String contact;

  /// Only in development builds of the backend.
  final String? devCode;

  @override
  State<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends State<OtpScreen> {
  final _code = TextEditingController();
  final _name = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _verify() async {
    final session = context.read<Session>();
    final isEmail = widget.contact.contains('@');
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await session.api.verifyOtp(
        phone: isEmail ? null : widget.contact,
        email: isEmail ? widget.contact : null,
        code: _code.text,
        name: _name.text.trim().isEmpty ? null : _name.text.trim(),
      );
      await session.signIn(res['accessToken'], res['user']);
      PushSetup.register(session.api).catchError((_) {});
      if (mounted) Navigator.popUntil(context, (r) => r.isFirst);
    } on ApiError catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(context.t('enterCode'))),
      body: ListView(padding: const EdgeInsets.all(24), children: [
        Text(context.t('codeSentTo', {'contact': widget.contact})),
        if (widget.devCode != null)
          Padding(padding: const EdgeInsets.only(top: 8), child: Text('Development code: ${widget.devCode}')),
        const SizedBox(height: 16),
        TextField(
          controller: _code,
          keyboardType: TextInputType.number,
          maxLength: 6,
          style: const TextStyle(fontSize: 24, letterSpacing: 8),
          decoration: InputDecoration(labelText: context.t('code'), border: const OutlineInputBorder()),
          onChanged: (_) => setState(() {}),
        ),
        TextField(
          controller: _name,
          decoration: InputDecoration(labelText: context.t('yourNameOptional'), border: const OutlineInputBorder()),
        ),
        if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: Colors.red))),
        const SizedBox(height: 16),
        FilledButton(onPressed: _busy || _code.text.length != 6 ? null : _verify, child: Text(context.t('signIn'))),
      ]),
    );
  }
}
