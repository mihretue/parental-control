import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'app.dart';
import 'services/push_setup.dart';
import 'services/session.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await PushSetup.init();
  final session = Session.create();
  await session.restore();
  runApp(ChangeNotifierProvider.value(value: session, child: const ParentApp()));
}
