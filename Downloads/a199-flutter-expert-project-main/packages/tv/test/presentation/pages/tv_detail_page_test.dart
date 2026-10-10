// test/presentation/pages/tv_detail_page_test.dart
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/episode.dart';
import 'package:ditonton/domain/entities/genre.dart';
import 'package:ditonton/domain/entities/season.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/entities/tv_detail.dart';
import 'package:ditonton/presentation/pages/season_detail_page.dart';
import 'package:ditonton/presentation/pages/tv_detail_page.dart';
import 'package:ditonton/presentation/provider/tv_detail_notifier.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';
import 'package:cached_network_image/cached_network_image.dart';

import 'tv_detail_page_test.mocks.dart';

/// ---- HttpOverrides: biar CachedNetworkImage gak nembak internet & gak "Invalid image data"
class _TestHttpOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) => _FakeHttpClient();
}

class _FakeHttpClient implements HttpClient {
  static final _transparentImage = base64Decode(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5GZb8AAAAASUVORK5CYII=',
  );

  @override
  Future<HttpClientRequest> getUrl(Uri url) async {
    return _FakeHttpClientRequest(_transparentImage);
  }

  @override
  noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeHttpClientRequest implements HttpClientRequest {
  final List<int> bytes;
  _FakeHttpClientRequest(this.bytes);

  @override
  Future<HttpClientResponse> close() async {
    return _FakeHttpClientResponse(bytes);
  }

  @override
  noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeHttpClientResponse extends Stream<List<int>>
    implements HttpClientResponse {
  final List<int> bytes;
  _FakeHttpClientResponse(this.bytes);

  @override
  int get statusCode => 200;

  @override
  int get contentLength => bytes.length;

  @override
  StreamSubscription<List<int>> listen(
    void Function(List<int>)? onData, {
    Function? onError,
    void Function()? onDone,
    bool? cancelOnError,
  }) {
    return Stream<List<int>>.fromIterable(<List<int>>[bytes]).listen(
      onData,
      onError: onError,
      onDone: onDone,
      cancelOnError: cancelOnError,
    );
  }

  @override
  noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

@GenerateMocks([TvDetailNotifier])
void main() {
  late MockTvDetailNotifier mockNotifier;

  setUpAll(() {
    HttpOverrides.global = _TestHttpOverrides();
  });

  tearDownAll(() {
    HttpOverrides.global = null;
  });

  Episode makeEpisode({
    int id = 1,
    int episodeNumber = 1,
    int seasonNumber = 1,
  }) {
    return Episode(
      airDate: '2020-01-01',
      episodeNumber: episodeNumber,
      id: id,
      name: 'Episode $episodeNumber',
      overview: 'overview',
      productionCode: 'code',
      runtime: 45,
      seasonNumber: seasonNumber,
      showId: 1,
      stillPath: '/still.jpg',
      voteAverage: 8.0,
      voteCount: 10,
    );
  }

  Season makeSeason({
    int id = 101,
    int seasonNumber = 1,
    List<Episode>? episodes,
  }) {
    return Season(
      airDate: '2020-01-01',
      episodeCount: 10,
      id: id,
      name: 'Season $seasonNumber',
      overview: 'Season overview',
      posterPath: '/s$seasonNumber.jpg',
      seasonNumber: seasonNumber,
      episodes: episodes ?? <Episode>[makeEpisode(seasonNumber: seasonNumber)],
    );
  }

  Tv makeTvRec({
    int id = 2,
    String? posterPath = 'rec.jpg',
    String? name = 'Rec TV',
  }) {
    return Tv(
      backdropPath: '',
      firstAirDate: '2020-01-01',
      genreIds: const [1, 2],
      id: id,
      name: name,
      originCountry: const ['US'],
      originalLanguage: 'en',
      originalName: name ?? 'Rec TV',
      overview: 'overview',
      popularity: 1.0,
      posterPath: posterPath,
      voteAverage: 8.0,
      voteCount: 1,
    );
  }

  TvDetail makeTvDetail({String? posterPath = 'poster.jpg'}) {
    final seasons = <Season>[
      makeSeason(
        seasonNumber: 1,
        episodes: <Episode>[makeEpisode(seasonNumber: 1, episodeNumber: 1)],
      ),
    ];

    return TvDetail(
      adult: false,
      backdropPath: '/backdrop.jpg',
      episodeRunTime: const [45],
      firstAirDate: '2020-01-01',
      genres: const [Genre(id: 1, name: 'Drama')],
      homepage: 'https://example.com',
      id: 1,
      inProduction: false,
      languages: const ['en'],
      lastAirDate: '2020-02-01',
      name: 'Test TV',
      numberOfEpisodes: 10,
      numberOfSeasons: 1,
      originCountry: const ['US'],
      originalLanguage: 'en',
      originalName: 'Test TV Original',
      overview: 'overview',
      popularity: 1.0,
      posterPath: posterPath,
      seasons: seasons,
      status: 'Ended',
      tagline: 'tagline',
      type: 'Scripted',
      voteAverage: 8.0,
      voteCount: 100,
    );
  }

  Widget makeTestableWidget({required int id}) {
    return ChangeNotifierProvider<TvDetailNotifier>.value(
      value: mockNotifier,
      child: MaterialApp(
        routes: {
          SeasonDetailPage.routeName: (context) {
            final args = ModalRoute.of(context)!.settings.arguments as Map;
            return Scaffold(
              body: Text('season-${args['tvId']}-${args['seasonNumber']}'),
            );
          },
          // buat ngecek pushReplacementNamed dari rekomendasi
          TvDetailPage.routeName: (context) {
            final arg = ModalRoute.of(context)!.settings.arguments;
            return Scaffold(body: Text('detail-$arg'));
          },
        },
        home: TvDetailPage(id: id),
      ),
    );
  }

  setUp(() {
    mockNotifier = MockTvDetailNotifier();

    // default stub biar aman
    when(mockNotifier.tvState).thenReturn(RequestState.empty);
    when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

    when(mockNotifier.tv).thenReturn(null);
    when(mockNotifier.tvRecommendations).thenReturn(<Tv>[]);

    when(mockNotifier.isAddedToWatchlist).thenReturn(false);

    when(mockNotifier.message).thenReturn('');
    when(mockNotifier.watchlistMessage).thenReturn('');

    when(mockNotifier.fetchTvDetail(any)).thenAnswer((_) async {});
    when(mockNotifier.loadWatchlistStatus(any)).thenAnswer((_) async {});
    when(mockNotifier.addWatchlist(any)).thenAnswer((_) async {});
    when(mockNotifier.removeFromWatchlist(any)).thenAnswer((_) async {});
  });

  testWidgets('initState memanggil fetchTvDetail & loadWatchlistStatus', (tester) async {
    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump(); // trigger postFrameCallback

    verify(mockNotifier.fetchTvDetail(1)).called(1);
    verify(mockNotifier.loadWatchlistStatus(1)).called(1);
  });

  testWidgets('loading menampilkan CircularProgressIndicator', (tester) async {
    when(mockNotifier.tvState).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('loaded tapi tv == null -> CircularProgressIndicator', (tester) async {
    when(mockNotifier.tvState).thenReturn(RequestState.loaded);
    when(mockNotifier.tv).thenReturn(null);

    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('error state -> tampil "Error" kalau message kosong, atau message kalau ada', (tester) async {
    when(mockNotifier.tvState).thenReturn(RequestState.error);
    when(mockNotifier.message).thenReturn('');

    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();
    expect(find.text('Error'), findsOneWidget);

    when(mockNotifier.message).thenReturn('Oops');
    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();
    expect(find.text('Oops'), findsOneWidget);
  });

  testWidgets('loaded tampil konten + add watchlist sukses -> SnackBar', (tester) async {
    when(mockNotifier.tvState).thenReturn(RequestState.loaded);
    when(mockNotifier.tv).thenReturn(makeTvDetail(posterPath: 'poster.jpg'));
    when(mockNotifier.isAddedToWatchlist).thenReturn(false);

    when(mockNotifier.watchlistMessage)
        .thenReturn(TvDetailNotifier.watchlistAddSuccessMessage);

    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();

    expect(find.text('Test TV'), findsOneWidget);
    expect(find.text('Watchlist'), findsOneWidget);

    await tester.tap(find.text('Watchlist'));
    await tester.pump(); // proses snackbar

    verify(mockNotifier.addWatchlist(any)).called(1);
    expect(find.byType(SnackBar), findsOneWidget);
    expect(find.text(TvDetailNotifier.watchlistAddSuccessMessage), findsOneWidget);
  });

  testWidgets('loaded + remove watchlist gagal -> AlertDialog', (tester) async {
    when(mockNotifier.tvState).thenReturn(RequestState.loaded);
    when(mockNotifier.tv).thenReturn(makeTvDetail(posterPath: 'poster.jpg'));
    when(mockNotifier.isAddedToWatchlist).thenReturn(true);

    when(mockNotifier.watchlistMessage).thenReturn('Gagal');

    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();

    await tester.tap(find.text('Watchlist'));
    await tester.pump(); // showDialog

    verify(mockNotifier.removeFromWatchlist(any)).called(1);
    expect(find.byType(AlertDialog), findsOneWidget);
    expect(find.text('Gagal'), findsOneWidget);
  });

  testWidgets('tap Season item -> navigasi ke SeasonDetailPage', (tester) async {
    when(mockNotifier.tvState).thenReturn(RequestState.loaded);
    when(mockNotifier.tv).thenReturn(makeTvDetail(posterPath: '')); // background bukan network
    when(mockNotifier.recommendationState).thenReturn(RequestState.empty);

    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();

    // cari CachedNetworkImage season (posterPath '/s1.jpg')
    final seasonPoster = find.byWidgetPredicate(
      (w) => w is CachedNetworkImage && (w.imageUrl.contains('s1.jpg')),
    );

    // scroll sampai kelihatan
    await tester.ensureVisible(seasonPoster.first);
    await tester.pump(const Duration(milliseconds: 100));

    await tester.tap(seasonPoster.first, warnIfMissed: false);
    await tester.pump(); // start route
    await tester.pump(const Duration(milliseconds: 500)); // finish route

    expect(find.text('season-1-1'), findsOneWidget);
  });
  testWidgets('recommendation loading -> progress', (tester) async {
    when(mockNotifier.tvState).thenReturn(RequestState.loaded);
    when(mockNotifier.tv).thenReturn(makeTvDetail(posterPath: ''));
    when(mockNotifier.recommendationState).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();

    expect(find.byType(CircularProgressIndicator), findsWidgets);
  });

  testWidgets('recommendation error -> message default kalau kosong, atau message kalau ada', (tester) async {
    when(mockNotifier.tvState).thenReturn(RequestState.loaded);
    when(mockNotifier.tv).thenReturn(makeTvDetail(posterPath: ''));
    when(mockNotifier.recommendationState).thenReturn(RequestState.error);

    when(mockNotifier.message).thenReturn('');
    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();
    expect(find.text('Failed to load recommendations'), findsOneWidget);

    when(mockNotifier.message).thenReturn('Err rec');
    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();
    expect(find.text('Err rec'), findsOneWidget);
  });

  testWidgets('recommendation loaded + tap item -> pushReplacementNamed ke detail', (tester) async {
    when(mockNotifier.tvState).thenReturn(RequestState.loaded);
    when(mockNotifier.tv).thenReturn(makeTvDetail(posterPath: '')); // background bukan network

    when(mockNotifier.recommendationState).thenReturn(RequestState.loaded);
    when(mockNotifier.tvRecommendations).thenReturn(<Tv>[
      makeTvRec(id: 2, posterPath: ''),        // shrink
      makeTvRec(id: 3, posterPath: 'rec.jpg'), // tappable
    ]);

    await tester.pumpWidget(makeTestableWidget(id: 1));
    await tester.pump();

    // cari CachedNetworkImage recommendation (rec.jpg)
    final recPoster = find.byWidgetPredicate(
      (w) => w is CachedNetworkImage && (w.imageUrl.contains('rec.jpg')),
    );

    await tester.ensureVisible(recPoster.first);
    await tester.pump(const Duration(milliseconds: 100));

    await tester.tap(recPoster.first, warnIfMissed: false);
    await tester.pump(); 
    await tester.pump(const Duration(milliseconds: 500));

    expect(find.text('detail-3'), findsOneWidget);
  });
}
