// test/presentation/pages/popular_tv_page_test.dart
import 'dart:io';

import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/presentation/pages/popular_tv_page.dart';
import 'package:ditonton/presentation/provider/popular_tv_notifier.dart';
import 'package:ditonton/presentation/widgets/tv_card_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'popular_tv_page_test.mocks.dart';

@GenerateMocks([PopularTvNotifier])
class _TestHttpOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) => _FakeHttpClient();
}

class _FakeHttpClient implements HttpClient {
  @override
  noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  late MockPopularTvNotifier mockNotifier;

  setUpAll(() {
    HttpOverrides.global = _TestHttpOverrides();
  });

  tearDownAll(() {
    HttpOverrides.global = null;
  });

  setUp(() {
    mockNotifier = MockPopularTvNotifier();

    // dipanggil initState (postFrameCallback)
    when(mockNotifier.fetchPopularTv()).thenAnswer((_) async {});

    // default getter biar aman
    when(mockNotifier.state).thenReturn(RequestState.loading);
    when(mockNotifier.tvList).thenReturn(<Tv>[]);
    when(mockNotifier.message).thenReturn('');
  });

  Widget makeTestableWidget(Widget body) {
    return ChangeNotifierProvider<PopularTvNotifier>.value(
      value: mockNotifier,
      child: MaterialApp(
        home: body,
      ),
    );
  }

  Future<void> pumpInit(WidgetTester tester) async {
    // 1x supaya postFrameCallback jalan
    await tester.pump();
    // 1x supaya Consumer rebuild
    await tester.pump(const Duration(milliseconds: 50));
  }

  const tTv = Tv(
    backdropPath: 'backdropPath',
    firstAirDate: '2020-01-01',
    genreIds: <int>[1, 2, 3],
    id: 1,
    name: 'name',
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'originalName',
    overview: 'overview',
    popularity: 1.0,
    posterPath: '/poster.jpg',
    voteAverage: 1.0,
    voteCount: 1,
  );

  testWidgets('initState should call fetchPopularTv', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(const PopularTvPage()));
    await pumpInit(tester);

    verify(mockNotifier.fetchPopularTv()).called(1);
  });

  testWidgets('when loading -> show CircularProgressIndicator', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(const PopularTvPage()));
    await pumpInit(tester);

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('when loaded -> show ListView and TvCard', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loaded);
    when(mockNotifier.tvList).thenReturn(<Tv>[tTv]);

    await tester.pumpWidget(makeTestableWidget(const PopularTvPage()));
    await pumpInit(tester);

    expect(find.byType(ListView), findsOneWidget);
    expect(find.byType(TvCard), findsOneWidget);
  });

  testWidgets('when error -> show error message text with key', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.error);
    when(mockNotifier.message).thenReturn('Something went wrong');

    await tester.pumpWidget(makeTestableWidget(const PopularTvPage()));
    await pumpInit(tester);

    expect(find.byKey(const Key('error_message')), findsOneWidget);
    expect(find.text('Something went wrong'), findsOneWidget);
  });
}
