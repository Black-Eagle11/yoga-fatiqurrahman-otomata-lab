import 'package:dartz/dartz.dart';
import 'package:ditonton/domain/entities/genre.dart';
import 'package:ditonton/domain/entities/season.dart';
import 'package:ditonton/domain/entities/tv_detail.dart';
import 'package:ditonton/domain/usecases/save_watchlist_tv.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/mockito.dart';

import '../../helpers/test_helper.mocks.dart';

void main() {
  late SaveWatchlistTv usecase;
  late MockTvRepository mockTvRepository;

  setUp(() {
    mockTvRepository = MockTvRepository();
    usecase = SaveWatchlistTv(mockTvRepository);
  });

  const tTvDetail = TvDetail(
    adult: false,
    backdropPath: '/path.jpg',
    episodeRunTime: <int>[60],
    firstAirDate: '2020-05-05',
    genres: <Genre>[],
    homepage: 'https://google.com',
    id: 1,
    inProduction: false,
    languages: <String>['en'],
    lastAirDate: '2020-06-06',
    name: 'Title',
    numberOfEpisodes: 10,
    numberOfSeasons: 1,
    originCountry: <String>['US'],
    originalLanguage: 'en',
    originalName: 'Original Title',
    overview: 'Overview',
    popularity: 1.0,
    posterPath: '/poster.jpg',
    seasons: <Season>[],
    status: 'Status',
    tagline: 'Tagline',
    type: 'Scripted',
    voteAverage: 1.0,
    voteCount: 1,
  );

  test('should save tv to the repository', () async {
    // arrange
    when(mockTvRepository.saveWatchlistTv(tTvDetail))
        .thenAnswer((_) async => const Right('Added to Watchlist'));

    // act
    final result = await usecase.execute(tTvDetail);

    // assert
    verify(mockTvRepository.saveWatchlistTv(tTvDetail)).called(1);
    expect(result, const Right('Added to Watchlist'));
  });
}
