import 'dart:async';
import 'dart:convert';
import 'dart:typed_data'; // Jangan lupa import ini

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  TestWidgetsFlutterBinding.ensureInitialized();

  // 1. Tetap matikan fetching network
  GoogleFonts.config.allowRuntimeFetching = false;

  // 2. Buat Manifest Palsu yang berisi daftar font yang dipakai
  // GoogleFonts biasanya mencari key dengan pola "google_fonts/NamaFont-Variant.ttf"
  final Map<String, dynamic> manifestMap = {
    'google_fonts/Poppins-Regular.ttf': ['google_fonts/Poppins-Regular.ttf'],
    'google_fonts/Poppins-Medium.ttf': ['google_fonts/Poppins-Medium.ttf'],
    'google_fonts/Poppins-Light.ttf': ['google_fonts/Poppins-Light.ttf'],
    'google_fonts/Poppins-SemiBold.ttf': ['google_fonts/Poppins-SemiBold.ttf'],
  };

  final ByteData manifestData = ByteData.view(
    Uint8List.fromList(utf8.encode(jsonEncode(manifestMap))).buffer,
  );

  final ByteData emptyFontData = ByteData(0); // File font kosong (dummy)

  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMessageHandler(
    'flutter/assets',
    (ByteData? message) async {
      if (message == null) return null;

      final String key = utf8.decode(message.buffer.asUint8List());

      if (key == 'AssetManifest.json' || key == 'FontManifest.json') {
        // Return manifest yang sudah kita isi data font
        return manifestData;
      }
      
      // Jika sistem mencoba me-load file font-nya, berikan data kosong saja
      // agar tidak error "Asset not found"
      if (key.startsWith('google_fonts/')) {
        return emptyFontData;
      }

      return null;
    },
  );

  return testMain();
}
