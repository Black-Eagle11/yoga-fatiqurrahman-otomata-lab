// lib/data/models/season_model.dart

import 'package:ditonton/domain/entities/season.dart';
import 'package:equatable/equatable.dart';

import 'episode_model.dart';

class SeasonModel extends Equatable {
  const SeasonModel({
    required this.id,
    required this.name,
    required this.overview,
    required this.posterPath,
    required this.seasonNumber,
    required this.airDate,
    required this.episodeCount,
    required this.episodes,
  });

  final int id;
  final String name;
  final String overview;
  final String? posterPath;
  final int seasonNumber;
  final String? airDate;
  final int episodeCount;

  // REQUIRED by your Season entity
  final List<EpisodeModel> episodes;

  factory SeasonModel.fromJson(Map<String, dynamic> json) => SeasonModel(
        id: (json['id'] as num?)?.toInt() ?? 0,
        name: (json['name'] as String?) ?? '',
        overview: (json['overview'] as String?) ?? '',
        posterPath: json['poster_path'] as String?,
        seasonNumber: (json['season_number'] as num?)?.toInt() ?? 0,
        airDate: json['air_date'] as String?,
        episodeCount: (json['episode_count'] as num?)?.toInt() ?? 0,
        episodes: (json['episodes'] as List?)
                ?.map((e) => EpisodeModel.fromJson(e as Map<String, dynamic>))
                .toList() ??
            <EpisodeModel>[],
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'overview': overview,
        'poster_path': posterPath,
        'season_number': seasonNumber,
        'air_date': airDate,
        'episode_count': episodeCount,
        'episodes': episodes.map((e) => e.toJson()).toList(),
      };

  Season toEntity() {
    return Season(
      id: id,
      name: name,
      overview: overview,
      posterPath: posterPath,
      seasonNumber: seasonNumber,
      airDate: airDate,
      episodeCount: episodeCount,
      episodes: episodes.map((e) => e.toEntity()).toList(),
    );
  }

  @override
  List<Object?> get props => [
        id,
        name,
        overview,
        posterPath,
        seasonNumber,
        airDate,
        episodeCount,
        episodes,
      ];
}
