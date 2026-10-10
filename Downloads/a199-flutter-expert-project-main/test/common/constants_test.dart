import 'package:ditonton/common/constants.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

void main() {
  setUpAll(() {
    TestWidgetsFlutterBinding.ensureInitialized();

    // BIAR DIA NYARI FONT DI ASSETS (bukan fetch)
    GoogleFonts.config.allowRuntimeFetching = false;
  });

  test('constants.dart should be fully covered', () {
    // base url
    expect(baseImageUrl, 'https://image.tmdb.org/t/p/w500');

    // colors (hindari .value deprecated)
    expect(kRichBlack.toARGB32(), const Color(0xFF000814).toARGB32());
    expect(kOxfordBlue.toARGB32(), const Color(0xFF001D3D).toARGB32());
    expect(kPrussianBlue.toARGB32(), const Color(0xFF003566).toARGB32());
    expect(kMikadoYellow.toARGB32(), const Color(0xFFffc300).toARGB32());
    expect(kDavysGrey.toARGB32(), const Color(0xFF4B5358).toARGB32());
    expect(kGrey.toARGB32(), const Color(0xFF303030).toARGB32());

    // text style (cukup cek properti inti)
    expect(kHeading5.fontSize, 23);
    expect(kHeading5.fontWeight, FontWeight.w400);

    expect(kHeading6.fontSize, 19);
    expect(kHeading6.fontWeight, FontWeight.w500);
    expect(kHeading6.letterSpacing, 0.15);

    expect(kSubtitle.fontSize, 15);
    expect(kSubtitle.fontWeight, FontWeight.w400);
    expect(kSubtitle.letterSpacing, 0.15);

    expect(kBodyText.fontSize, 13);
    expect(kBodyText.fontWeight, FontWeight.w400);
    expect(kBodyText.letterSpacing, 0.25);

    // text theme
    expect(kTextTheme.headlineMedium, kHeading5);
    expect(kTextTheme.headlineSmall, kHeading6);
    expect(kTextTheme.labelMedium, kSubtitle);
    expect(kTextTheme.bodyMedium, kBodyText);

    // drawer theme
    expect(kDrawerTheme.backgroundColor, Colors.grey.shade700);

    // color scheme
    expect(kColorScheme.primary, kMikadoYellow);
    expect(kColorScheme.secondary, kPrussianBlue);
    expect(kColorScheme.secondaryContainer, kPrussianBlue);
    expect(kColorScheme.surface, kRichBlack);
    expect(kColorScheme.error, Colors.red);
    expect(kColorScheme.onPrimary, kRichBlack);
    expect(kColorScheme.onSecondary, Colors.white);
    expect(kColorScheme.onSurface, Colors.white);
    expect(kColorScheme.onError, Colors.white);
    expect(kColorScheme.brightness, Brightness.dark);
  });
}
