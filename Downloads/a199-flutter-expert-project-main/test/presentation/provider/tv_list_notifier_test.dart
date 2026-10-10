import 'package:dartz/dartz.dart';
import 'package:ditonton/common/failure.dart';
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/usecases/get_on_the_air_tv.dart';
import 'package:ditonton/domain/usecases/get_popular_tv.dart';
import 'package:ditonton/domain/usecases/get_top_rated_tv.dart';
import 'package:ditonton/presentation/provider/tv_list_notifier.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';

import 'tv_list_notifier_test.mocks.dart';

@GenerateMocks([GetOnTheAirTv, GetPopularTv, GetTopRatedTv])
void main() {
  late TvListNotifier provider;
  late MockGetOnTheAirTv mockGetOnTheAirTv;
  late MockGetPopularTv mockGetPopularTv;
  late MockGetTopRatedTv mockGetTopRatedTv;
  late int listenerCallCount;

  setUp(() {
    listenerCallCount = 0;
    mockGetOnTheAirTv = MockGetOnTheAirTv();
    mockGetPopularTv = MockGetPopularTv();
    mockGetTopRatedTv = MockGetTopRatedTv();

    provider = TvListNotifier(
      getOnTheAirTv: mockGetOnTheAirTv,
      getPopularTv: mockGetPopularTv,
      getTopRatedTv: mockGetTopRatedTv,
    )..addListener(() {
        listenerCallCount += 1;
      });
  });

  const tTv = Tv(
    backdropPath: 'backdropPath',
    firstAirDate: '2020-05-05',
    genreIds: <int>[1, 2, 3],
    id: 1,
    name: 'name',
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'originalName',
    overview: 'overview',
    popularity: 1.0,
    posterPath: 'posterPath',
    voteAverage: 1.0,
    voteCount: 1,
  );

  const tTvList = <Tv>[tTv];

  group('On The Air TV', () {
    test('initial state should be empty', () {
      expect(provider.onTheAirState, RequestState.empty);
      expect(provider.onTheAirTv, <Tv>[]);
      expect(provider.message, '');
    });

    test('should get data from the usecase', () async {
      when(mockGetOnTheAirTv.execute())
          .thenAnswer((_) async => const Right<Failure, List<Tv>>(tTvList));

      await provider.fetchOnTheAirTv();

      verify(mockGetOnTheAirTv.execute()).called(1);
    });

    test('should change state to loading when called', () async {
      // IMPORTANT: stub dulu, biar execute() gak null saat future jalan
      when(mockGetOnTheAirTv.execute())
          .thenAnswer((_) async => const Right<Failure, List<Tv>>(tTvList));

      final future = provider.fetchOnTheAirTv();

      expect(provider.onTheAirState, RequestState.loading);

      await future;
    });

    test('should update state + data when success', () async {
      when(mockGetOnTheAirTv.execute())
          .thenAnswer((_) async => const Right<Failure, List<Tv>>(tTvList));

      await provider.fetchOnTheAirTv();

      expect(provider.onTheAirState, RequestState.loaded);
      expect(provider.onTheAirTv, tTvList);
      expect(listenerCallCount, 2);
    });

    test('should update state + message when error', () async {
      when(mockGetOnTheAirTv.execute()).thenAnswer(
        (_) async => const Left<Failure, List<Tv>>(ServerFailure('Server Failure')),
      );

      await provider.fetchOnTheAirTv();

      expect(provider.onTheAirState, RequestState.error);
      expect(provider.message, 'Server Failure');
      expect(listenerCallCount, 2);
    });
  });

  group('Popular TV', () {
    test('should change state to loading when called', () async {
      when(mockGetPopularTv.execute())
          .thenAnswer((_) async => const Right<Failure, List<Tv>>(tTvList));

      final future = provider.fetchPopularTv();

      expect(provider.popularTvState, RequestState.loading);

      await future;
    });

    test('should update state + data when success', () async {
      when(mockGetPopularTv.execute())
          .thenAnswer((_) async => const Right<Failure, List<Tv>>(tTvList));

      await provider.fetchPopularTv();

      expect(provider.popularTvState, RequestState.loaded);
      expect(provider.popularTv, tTvList);
      expect(listenerCallCount, 2);
    });

    test('should update state + message when error', () async {
      when(mockGetPopularTv.execute()).thenAnswer(
        (_) async => const Left<Failure, List<Tv>>(ServerFailure('Server Failure')),
      );

      await provider.fetchPopularTv();

      expect(provider.popularTvState, RequestState.error);
      expect(provider.message, 'Server Failure');
      expect(listenerCallCount, 2);
    });
  });

  group('Top Rated TV', () {
    test('should change state to loading when called', () async {
      when(mockGetTopRatedTv.execute())
          .thenAnswer((_) async => const Right<Failure, List<Tv>>(tTvList));

      final future = provider.fetchTopRatedTv();

      expect(provider.topRatedTvState, RequestState.loading);

      await future;
    });

    test('should update state + data when success', () async {
      when(mockGetTopRatedTv.execute())
          .thenAnswer((_) async => const Right<Failure, List<Tv>>(tTvList));

      await provider.fetchTopRatedTv();

      expect(provider.topRatedTvState, RequestState.loaded);
      expect(provider.topRatedTv, tTvList);
      expect(listenerCallCount, 2);
    });

    test('should update state + message when error', () async {
      when(mockGetTopRatedTv.execute()).thenAnswer(
        (_) async => const Left<Failure, List<Tv>>(ServerFailure('Server Failure')),
      );

      await provider.fetchTopRatedTv();

      expect(provider.topRatedTvState, RequestState.error);
      expect(provider.message, 'Server Failure');
      expect(listenerCallCount, 2);
    });
  });
}
