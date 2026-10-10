// test/presentation/provider/watchlist_tv_notifier_test.dart
import 'package:dartz/dartz.dart';
import 'package:ditonton/common/failure.dart';
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/usecases/get_watchlist_tv.dart';
import 'package:ditonton/presentation/provider/watchlist_tv_notifier.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';

import 'watchlist_tv_notifier_test.mocks.dart';

@GenerateMocks([GetWatchlistTv])
void main() {
  late WatchlistTvNotifier provider;
  late MockGetWatchlistTv mockGetWatchlistTv;
  late int listenerCallCount;

  setUp(() {
    listenerCallCount = 0;
    mockGetWatchlistTv = MockGetWatchlistTv();
    provider = WatchlistTvNotifier(
      getWatchlistTv: mockGetWatchlistTv,
    )..addListener(() {
        listenerCallCount += 1;
      });
  });

  const tTv = Tv(
    backdropPath: '/backdrop.jpg',
    firstAirDate: '2020-05-05',
    genreIds: <int>[1, 2],
    id: 1,
    name: 'Title',
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'Original Title',
    overview: 'Overview',
    popularity: 1.0,
    posterPath: '/poster.jpg',
    voteAverage: 8.0,
    voteCount: 10,
  );

  final List<Tv> tTvList = <Tv>[tTv];

  test('should change tv data when data is gotten successfully', () async {
    // arrange
    when(mockGetWatchlistTv.execute()).thenAnswer(
      (_) async => Right<Failure, List<Tv>>(tTvList),
    );

    // act
    await provider.fetchWatchlistTv();

    // assert
    expect(provider.watchlistState, RequestState.loaded);
    expect(provider.watchlistTvs, equals(tTvList));
    expect(listenerCallCount, 2);
  });

  test('should return error when data is unsuccessful', () async {
    // arrange
    when(mockGetWatchlistTv.execute()).thenAnswer(
      (_) async => const Left<Failure, List<Tv>>(
        DatabaseFailure("Can't get data"),
      ),
    );

    // act
    await provider.fetchWatchlistTv();

    // assert
    expect(provider.watchlistState, RequestState.error);
    expect(provider.message, "Can't get data");
    expect(listenerCallCount, 2);
  });
}
