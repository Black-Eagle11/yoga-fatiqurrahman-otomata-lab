// test/presentation/pages/season_detail_page_test.dart
import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/episode.dart';
import 'package:ditonton/domain/entities/season_detail.dart';
import 'package:ditonton/presentation/pages/season_detail_page.dart';
import 'package:ditonton/presentation/provider/season_detail_notifier.dart';
import 'package:ditonton/presentation/widgets/episode_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'season_detail_page_test.mocks.dart';

@GenerateMocks([SeasonDetailNotifier])
void main() {
  late MockSeasonDetailNotifier mockNotifier;

  setUpAll(() {
    // Biar CachedNetworkImage gak beneran network (jaga-jaga).
    HttpOverrides.global = _TestHttpOverrides();
    WidgetController.hitTestWarningShouldBeFatal = false;
  });

  tearDownAll(() {
    HttpOverrides.global = null;
  });

  setUp(() {
    mockNotifier = MockSeasonDetailNotifier();

    // initState -> postFrameCallback
    when(
      mockNotifier.fetchSeasonDetail(
        tvId: anyNamed('tvId'),
        seasonNumber: anyNamed('seasonNumber'),
      ),
    ).thenAnswer((_) async {});

    // default getter biar aman
    when(mockNotifier.state).thenReturn(RequestState.loading);
    when(mockNotifier.season).thenReturn(null);
    when(mockNotifier.message).thenReturn('');
  });

  Widget makeTestableWidget(Widget body) {
    return ChangeNotifierProvider<SeasonDetailNotifier>.value(
      value: mockNotifier,
      child: MaterialApp(home: body),
    );
  }

  Future<void> pumpInit(WidgetTester tester) async {
    // 1x biar postFrameCallback jalan
    await tester.pump();
    // 1x biar Consumer rebuild
    await tester.pump(const Duration(milliseconds: 50));
  }

  testWidgets('initState should call fetchSeasonDetail', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(
      makeTestableWidget(
        const SeasonDetailPage(tvId: 1, seasonNumber: 1),
      ),
    );
    await pumpInit(tester);

    verify(
      mockNotifier.fetchSeasonDetail(tvId: 1, seasonNumber: 1),
    ).called(1);
  });

  testWidgets('when loading -> show CircularProgressIndicator', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(
      makeTestableWidget(
        const SeasonDetailPage(tvId: 1, seasonNumber: 1),
      ),
    );
    await pumpInit(tester);

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('when error -> show error message text with key', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.error);
    when(mockNotifier.message).thenReturn('Boom');

    await tester.pumpWidget(
      makeTestableWidget(
        const SeasonDetailPage(tvId: 1, seasonNumber: 1),
      ),
    );
    await pumpInit(tester);

    expect(find.byKey(const Key('error_message')), findsOneWidget);
    expect(find.text('Boom'), findsOneWidget);
  });

  testWidgets('when loaded but season == null -> show progress', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loaded);
    when(mockNotifier.season).thenReturn(null);

    await tester.pumpWidget(
      makeTestableWidget(
        const SeasonDetailPage(tvId: 1, seasonNumber: 1),
      ),
    );
    await pumpInit(tester);

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('when loaded -> render title, overview, and episode list',
      (tester) async {
    final fakeSeason = _FakeSeasonDetail(
      seasonNumber: 1,
      name: 'Season 1',
      overview: 'overview',
      airDate: '2020-01-01',
      posterPath: '', // kosong biar gak hit network image
      episodes: <Episode>[
        _FakeEpisode(
          episodeNumber: 1,
          name: 'Episode 1',
          overview: 'ep overview',
          stillPath: '', // kosong biar aman
          runtime: 45,
          airDate: '2020-01-01',
          voteAverage: 8.0,
        ),
      ],
    );

    when(mockNotifier.state).thenReturn(RequestState.loaded);
    when(mockNotifier.season).thenReturn(fakeSeason);

    await tester.pumpWidget(
      makeTestableWidget(
        const SeasonDetailPage(tvId: 1, seasonNumber: 1),
      ),
    );
    await pumpInit(tester);

    // AppBar
    expect(find.text('Season Detail'), findsOneWidget);

    // Judul season
    expect(find.text('Season 1'), findsOneWidget);

    // Subtitle mengandung "1 Episode"
    expect(find.textContaining('1 Episode'), findsOneWidget);

    // Section Overview
    expect(find.text('Overview'), findsOneWidget);
    expect(find.text('overview'), findsOneWidget);

    // Section Episodes (di page ada "Episodes" + EpisodeList juga punya "Episodes")
    expect(find.text('Episodes'), findsWidgets);

    // EpisodeList tampil
    expect(find.byType(EpisodeList), findsOneWidget);
    expect(find.text('Episode 1'), findsOneWidget);
    expect(find.text('ep overview'), findsOneWidget);
  });
}

/// =========================
/// Fakes biar gak tergantung constructor entity
/// =========================

class _FakeSeasonDetail extends Fake implements SeasonDetail {
  _FakeSeasonDetail({
    required int seasonNumber,
    required String name,
    required String overview,
    required String? airDate,
    required String? posterPath,
    required List<Episode> episodes,
  })  : _seasonNumber = seasonNumber,
        _name = name,
        _overview = overview,
        _airDate = airDate,
        _posterPath = posterPath,
        _episodes = episodes;

  final int _seasonNumber;
  final String _name;
  final String _overview;
  final String? _airDate;
  final String? _posterPath;
  final List<Episode> _episodes;

  @override
  int get seasonNumber => _seasonNumber;

  @override
  String? get name => _name;

  @override
  String? get overview => _overview;

  @override
  String? get airDate => _airDate;

  @override
  String? get posterPath => _posterPath;

  @override
  List<Episode> get episodes => _episodes;
}

class _FakeEpisode extends Fake implements Episode {
  _FakeEpisode({
    required int episodeNumber,
    required String name,
    required String overview,
    required String? stillPath,
    required int? runtime,
    required String? airDate,
    required double? voteAverage,
  })  : _episodeNumber = episodeNumber,
        _name = name,
        _overview = overview,
        _stillPath = stillPath,
        _runtime = runtime,
        _airDate = airDate,
        _voteAverage = voteAverage;

  final int _episodeNumber;
  final String _name;
  final String _overview;
  final String? _stillPath;
  final int? _runtime;
  final String? _airDate;
  final double? _voteAverage;

  @override
  int get episodeNumber => _episodeNumber;

  @override
  String? get name => _name;

  @override
  String? get overview => _overview;

  @override
  String? get stillPath => _stillPath;

  @override
  int? get runtime => _runtime;

  @override
  String? get airDate => _airDate;

  @override
  double? get voteAverage => _voteAverage;
}

/// =========================
/// HttpOverrides buat CachedNetworkImage (jaga-jaga)
/// =========================

class _TestHttpOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) => _TestHttpClient();
}

class _TestHttpClient extends Fake implements HttpClient {
  @override
  Future<HttpClientRequest> getUrl(Uri url) async => _TestHttpClientRequest();

  @override
  Future<HttpClientRequest> openUrl(String method, Uri url) async =>
      _TestHttpClientRequest();
}

class _TestHttpClientRequest extends Fake implements HttpClientRequest {
  @override
  Future<HttpClientResponse> close() async => _TestHttpClientResponse();
}

class _TestHttpClientResponse extends Fake implements HttpClientResponse {
  @override
  int get statusCode => HttpStatus.ok;

  @override
  int get contentLength => _transparentImage.length;

  @override
  StreamSubscription<List<int>> listen(
    void Function(List<int>)? onData, {
    Function? onError,
    void Function()? onDone,
    bool? cancelOnError,
  }) {
    final stream = Stream<List<int>>.fromIterable(<List<int>>[_transparentImage]);
    return stream.listen(
      onData,
      onError: onError,
      onDone: onDone,
      cancelOnError: cancelOnError,
    );
  }
}

final Uint8List _transparentImage = Uint8List.fromList(_kTransparentImage);

const List<int> _kTransparentImage = <int>[
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
  0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
  0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
  0x42, 0x60, 0x82,
];
